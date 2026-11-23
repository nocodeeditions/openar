// Connexion okto.it : AR est un client OAuth public (« okar_ar ») du serveur d'autorisation d'ai.okto.it
// (app.okto.it 0.32.0, docs/applis.md § 7 ter). Pas de clé à coller : la personne se connecte avec son compte okto.it,
// choisit les espaces ouverts à AR, et AR reçoit un jeton d'une heure (renouvelé, 30 jours au plus sans se reconnecter),
// utilisable seulement pour publier des applis (pas pour le reste d'okto.it).
// - Fenêtre de connexion à part (window.open) : l'éditeur et le projet ouvert restent en place. Retour sur
//   plugins/okto/public/okto-login.html (servie à la racine, adresse de retour enregistrée sur app.okto.it), qui renvoie le code par BroadcastChannel (et window.opener s'il existe encore).
// - PKCE S256 obligatoire ; `state` et émetteur (`iss`) vérifiés au retour.
// - Jetons gardés sur ce poste (localStorage), comme les réglages de publication ; renouvellement sous verrou
//   (navigator.locks) : deux onglets ne consomment pas le même jeton de renouvellement (il est à usage unique).
// - Retrait de l'accès : okto.it › Mon compte › Connexions IA et applis ; « Se déconnecter » ici oublie les jetons.

export const OKTO_ISSUER = "https://ai.okto.it";
export const OKTO_CLIENT_ID = "okar_ar";
const STORE = "ar:okto-session";
const CHANNEL = "ar-okto-login";
/** Événement envoyé sur window quand la connexion change (dans cette fenêtre). */
export const OKTO_SESSION_EVENT = "ar-okto";

export interface OktoSession {
  access: string;
  refresh: string;
  /** Fin de validité du jeton d'accès (ms). */
  exp: number;
  /** Adresse du compte connecté, pour l'afficher (rendue par app.okto.it, vide si inconnue). */
  email: string;
}

export class OktoAuthError extends Error {
  readonly code = "session";
}

const redirectUri = (): string => `${location.origin}/okto-login.html`;

const isObj = (v: unknown): v is object => typeof v === "object" && v !== null;
const str = (o: unknown, k: string): string => {
  const v: unknown = isObj(o) ? Reflect.get(o, k) : undefined;
  return typeof v === "string" ? v : "";
};

export function loadOktoSession(): OktoSession | null {
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(STORE) ?? "null");
    const access = str(raw, "access");
    const refresh = str(raw, "refresh");
    const exp: unknown = isObj(raw) ? Reflect.get(raw, "exp") : undefined;
    if (!access.startsWith("okat_") || !refresh.startsWith("okrt_") || typeof exp !== "number") return null;
    return { access, refresh, exp, email: str(raw, "email") };
  } catch {
    return null;
  }
}

function saveSession(s: OktoSession | null): void {
  try {
    if (s) localStorage.setItem(STORE, JSON.stringify(s));
    else localStorage.removeItem(STORE);
  } catch {
    // stockage indisponible (navigation privée) : la connexion ne survivra pas à la fenêtre
  }
  window.dispatchEvent(new Event(OKTO_SESSION_EVENT));
}

/** Retient l'adresse du compte (lue sur app.okto.it après la connexion). */
export function rememberOktoEmail(email: string): void {
  const s = loadOktoSession();
  if (s && s.email !== email) saveSession({ ...s, email });
}

export function oktoLogout(): void {
  saveSession(null);
}

// ---------- PKCE ----------

const b64url = (bytes: Uint8Array): string => {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

export const randomToken = (): string => b64url(crypto.getRandomValues(new Uint8Array(32)));

/** code_challenge S256 d'un code_verifier (RFC 7636). */
export async function pkceChallenge(verifier: string): Promise<string> {
  return b64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
}

// ---------- jetons ----------

async function tokenCall(form: Record<string, string>): Promise<OktoSession> {
  let res: Response;
  try {
    res = await fetch(`${OKTO_ISSUER}/oauth/token`, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: OKTO_CLIENT_ID, ...form }),
      cache: "no-store",
    });
  } catch {
    throw new Error("okto.it ne répond pas : vérifiez la connexion à Internet.");
  }
  const out: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    if (str(out, "error") === "invalid_grant") throw new OktoAuthError("Connexion okto.it expirée ou retirée : reconnectez-vous.");
    throw new Error(str(out, "error_description") || `okto.it a refusé la connexion (${res.status}).`);
  }
  const access = str(out, "access_token");
  const refresh = str(out, "refresh_token");
  const ttl: unknown = isObj(out) ? Reflect.get(out, "expires_in") : undefined;
  if (!access.startsWith("okat_") || !refresh.startsWith("okrt_") || typeof ttl !== "number") throw new Error("Réponse inattendue d'okto.it à la connexion.");
  return { access, refresh, exp: Date.now() + ttl * 1000, email: loadOktoSession()?.email ?? "" };
}

const MARGIN_MS = 2 * 60_000;

/** Exécute `fn` sous un verrou partagé par les onglets (si le navigateur le permet). */
async function locked<T>(fn: () => Promise<T>): Promise<T> {
  if (typeof navigator !== "undefined" && "locks" in navigator) return navigator.locks.request("ar-okto-refresh", fn);
  return fn();
}

/**
 * Jeton d'accès valable au moins deux minutes (renouvelé au besoin). Connexion absente, expirée ou retirée :
 * OktoAuthError, et la connexion est oubliée.
 */
export async function oktoAccess(): Promise<string> {
  const now = loadOktoSession();
  if (!now) throw new OktoAuthError("Connectez-vous à okto.it pour publier.");
  if (now.exp - MARGIN_MS > Date.now()) return now.access;
  return locked(async () => {
    // Un autre onglet a peut-être renouvelé pendant l'attente du verrou.
    const s = loadOktoSession();
    if (!s) throw new OktoAuthError("Connectez-vous à okto.it pour publier.");
    if (s.exp - MARGIN_MS > Date.now()) return s.access;
    try {
      const next = await tokenCall({ grant_type: "refresh_token", refresh_token: s.refresh });
      saveSession(next);
      return next.access;
    } catch (e) {
      if (e instanceof OktoAuthError) saveSession(null);
      throw e;
    }
  });
}

// ---------- connexion ----------

export interface OktoLogin {
  /** Connexion terminée (jetons gardés) ou refusée. */
  done: Promise<void>;
  /** Abandonne l'attente (fenêtre fermée sans finir, par exemple). */
  cancel: () => void;
}

/**
 * Ouvre la fenêtre de connexion okto.it. À appeler directement depuis un clic (sinon le navigateur bloque la
 * fenêtre). La fenêtre est ouverte tout de suite, l'adresse d'autorisation y est chargée une fois PKCE prêt.
 */
export function oktoLogin(): OktoLogin {
  const w = Math.min(520, screen.availWidth);
  const h = Math.min(760, screen.availHeight);
  const popup = window.open("", "okto-login", `popup,width=${w},height=${h},left=${Math.round((screen.availWidth - w) / 2)},top=${Math.round((screen.availHeight - h) / 2)}`);
  let cancel: () => void = () => undefined;
  const done = new Promise<void>((resolve, reject) => {
    if (!popup) {
      reject(new Error("La fenêtre de connexion a été bloquée : autorisez les fenêtres pour ce site, puis recommencez."));
      return;
    }
    const verifier = randomToken();
    const state = randomToken();
    const channel = typeof BroadcastChannel === "undefined" ? null : new BroadcastChannel(CHANNEL);
    let settled = false;
    const timer = window.setTimeout(() => finish(new Error("Connexion okto.it trop longue : recommencez.")), 15 * 60_000);
    function finish(err: Error | null) {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      window.removeEventListener("message", onWindow);
      channel?.close();
      if (err) reject(err);
      else resolve();
    }
    cancel = () => {
      try {
        popup.close();
      } catch {
        // fenêtre déjà fermée ou d'une autre origine
      }
      finish(new Error("Connexion annulée."));
    };
    const onData = (data: unknown) => {
      if (settled || str(data, "type") !== "okto-login" || str(data, "state") !== state) return;
      if (str(data, "error")) {
        finish(new Error(str(data, "error") === "access_denied" ? "Connexion refusée sur okto.it." : `Connexion impossible (${str(data, "error")}).`));
        return;
      }
      const iss = str(data, "iss");
      if (iss && iss !== OKTO_ISSUER) {
        finish(new Error("Réponse de connexion d'un autre serveur : ignorée."));
        return;
      }
      const code = str(data, "code");
      if (!code) {
        finish(new Error("Réponse de connexion incomplète : recommencez."));
        return;
      }
      tokenCall({ grant_type: "authorization_code", code, redirect_uri: redirectUri(), code_verifier: verifier })
        .then((s) => {
          saveSession(s);
          finish(null);
        })
        .catch((e: unknown) => finish(e instanceof Error ? e : new Error(String(e))));
    };
    function onWindow(e: MessageEvent) {
      if (e.origin === location.origin) onData(e.data);
    }
    window.addEventListener("message", onWindow);
    if (channel) channel.onmessage = (e: MessageEvent) => onData(e.data);
    void pkceChallenge(verifier).then((challenge) => {
      const url = new URL(`${OKTO_ISSUER}/oauth/authorize`);
      url.search = new URLSearchParams({
        client_id: OKTO_CLIENT_ID,
        redirect_uri: redirectUri(),
        response_type: "code",
        code_challenge: challenge,
        code_challenge_method: "S256",
        state,
      }).toString();
      try {
        popup.location.href = url.toString();
      } catch {
        finish(new Error("La fenêtre de connexion a été fermée."));
      }
    });
  });
  return { done, cancel: () => cancel() };
}
