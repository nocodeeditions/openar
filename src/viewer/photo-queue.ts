// File d'attente des photos publiées sur un site (réglage « photos » du projet) quand le réseau lâche : la photo est
// mise de côté dans le téléphone (IndexedDB) AVANT l'envoi et n'en sort qu'une fois que le site a répondu « ok ».
// Sinon elle repart toute seule : au retour du réseau, au retour sur la page, à l'ouverture de n'importe quel projet
// du lecteur, et toutes les 30 s tant qu'il en reste. Safari sur iPhone n'envoie rien tant qu'aucune page du lecteur
// n'est ouverte.
//
// Chaque photo porte un identifiant tiré ici (clientUploadId) : si le site avait tout reçu et que seule la réponse
// s'est perdue, le renvoi ne crée pas une deuxième photo. Elle porte aussi l'heure de prise de vue (capturedAt) :
// envoyée plus tard, elle garde sa place dans le temps.

const DB_NAME = "ar-photo-uploads";
const STORE = "pending";
const REQUEST_TIMEOUT_MS = 120_000;
const RETRY_INTERVAL_MS = 30_000;
/** Au-delà, le site ignorerait la date de prise de vue : la photo est abandonnée. */
const MAX_AGE_MS = 30 * 24 * 3600_000;

export type PhotoFields = Record<string, string | number | null>;

interface Entry {
  id: string;
  endpoint: string;
  blob: Blob;
  filename: string;
  fields: PhotoFields;
  capturedAt: number;
}

type PostResult = { kind: "sent"; duplicate: boolean } | { kind: "rejected"; error: string } | { kind: "retry" };

/** Résultat d'un envoi : parti, ou gardé sur le téléphone (il repartira seul). */
export type SendResult = "sent" | "queued";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open(DB_NAME, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error ?? new Error("IndexedDB"));
  });
}

async function withStore<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDb();
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const req = fn(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error ?? new Error("IndexedDB"));
      tx.onabort = () => reject(tx.error ?? new Error("IndexedDB"));
    });
  } finally {
    db.close();
  }
}

const put = (e: Entry) => withStore("readwrite", (s) => s.put(e));
const remove = (id: string) => withStore("readwrite", (s) => s.delete(id));
const all = () => withStore("readonly", (s) => s.getAll() as IDBRequest<Entry[]>);

function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
}

async function post(e: Entry): Promise<PostResult> {
  const fd = new FormData();
  fd.append("photo", e.blob, e.filename);
  for (const [k, v] of Object.entries(e.fields)) if (v !== null && v !== "") fd.append(k, String(v));
  fd.append("clientUploadId", e.id);
  fd.append("capturedAt", String(e.capturedAt));
  const ctrl = new AbortController();
  const timer = window.setTimeout(() => ctrl.abort(), REQUEST_TIMEOUT_MS);
  try {
    const res = await fetch(e.endpoint, { method: "POST", body: fd, signal: ctrl.signal });
    const body: unknown = await res.json().catch(() => null);
    const get = (k: string): unknown => (typeof body === "object" && body !== null ? Reflect.get(body, k) : undefined);
    if (res.ok && get("ok") === true) return { kind: "sent", duplicate: get("duplicate") === true };
    // Refus définitif du site (photo trop lourde, champ refusé) : inutile de réessayer.
    if (res.status >= 400 && res.status < 500 && res.status !== 408 && res.status !== 429) {
      const err = get("error");
      return { kind: "rejected", error: typeof err === "string" && err ? err : `erreur ${res.status}` };
    }
    return { kind: "retry" };
  } catch {
    return { kind: "retry" };
  } finally {
    window.clearTimeout(timer);
  }
}

/** File d'attente du lecteur ; `say` montre un message bref au visiteur. */
export function createPhotoQueue(say: (msg: string) => void) {
  const inFlight = new Set<string>();
  let flushing: Promise<void> | null = null;
  let retryTimer = 0;
  let started = false;

  const scheduleRetry = () => {
    if (!retryTimer) retryTimer = window.setInterval(() => void flush(), RETRY_INTERVAL_MS);
  };
  const stopRetry = () => {
    window.clearInterval(retryTimer);
    retryTimer = 0;
  };

  async function flushOnce(): Promise<void> {
    let entries: Entry[];
    try {
      entries = await all();
    } catch {
      return;
    }
    entries.sort((a, b) => a.capturedAt - b.capturedAt);
    let remaining = 0;
    for (const [i, e] of entries.entries()) {
      if (inFlight.has(e.id)) {
        remaining++;
        continue;
      }
      if (Date.now() - e.capturedAt > MAX_AGE_MS) {
        await remove(e.id).catch(() => undefined);
        continue;
      }
      inFlight.add(e.id);
      let r: PostResult;
      try {
        r = await post(e);
      } finally {
        inFlight.delete(e.id);
      }
      if (r.kind === "retry") {
        // Toujours pas de réseau : les suivantes attendront aussi.
        remaining += entries.length - i;
        break;
      }
      await remove(e.id).catch(() => undefined);
      if (r.kind === "sent") {
        if (!r.duplicate) say("Photo en attente publiée");
      } else {
        console.warn("photo en attente refusée", r.error);
        say(`Photo en attente refusée : ${r.error}`);
      }
    }
    if (remaining) scheduleRetry();
    else stopRetry();
  }

  /** Vide la file (un seul onglet à la fois). */
  function flush(): Promise<void> {
    if (flushing) return flushing;
    const run = navigator.locks?.request ? navigator.locks.request(DB_NAME, { ifAvailable: true }, (lock) => (lock ? flushOnce() : undefined)) : flushOnce();
    flushing = Promise.resolve(run)
      .then(() => undefined)
      .catch((e: unknown) => console.error("photos en attente", e))
      .finally(() => (flushing = null));
    return flushing;
  }

  /**
   * Envoi d'une photo par le visiteur : "sent", ou "queued" (gardée sur le téléphone, elle repartira seule). Rejette si
   * le site refuse la photo, ou si le réseau a lâché sans que le téléphone ait pu la garder.
   */
  async function send(endpoint: string, blob: Blob, filename: string, fields: PhotoFields, capturedAt: number): Promise<SendResult> {
    const e: Entry = { id: newId(), endpoint, blob, filename, fields, capturedAt };
    let stored = false;
    try {
      await put(e);
      stored = true;
    } catch (err) {
      console.warn("photo : mise de côté impossible, envoi direct", err);
    }
    inFlight.add(e.id);
    let r: PostResult;
    try {
      r = await post(e);
    } finally {
      inFlight.delete(e.id);
    }
    if (r.kind !== "retry" && stored) await remove(e.id).catch(() => undefined);
    if (r.kind === "sent") return "sent";
    if (r.kind === "rejected") throw new Error(r.error);
    if (!stored) throw new Error("Pas de réseau");
    scheduleRetry();
    return "queued";
  }

  /** Renvoie les photos restées en attente (au chargement, au retour du réseau, au retour sur la page). */
  function start(): void {
    if (started || typeof indexedDB === "undefined") return;
    started = true;
    window.addEventListener("online", () => void flush());
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") void flush();
    });
    // Laisse la scène se charger avant de renvoyer de grosses photos.
    window.setTimeout(() => void flush(), 3000);
  }

  return { send, flush, start };
}
