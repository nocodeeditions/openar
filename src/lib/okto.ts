// Généré par app.okto.it à chaque activation de fonctionnalité : ne pas
// modifier à la main, ce fichier serait écrasé. Côté serveur uniquement
// (OKTO_KEY ne doit jamais atteindre le navigateur). Fonctionnalités : auth.
import { createHmac, timingSafeEqual } from "node:crypto";

if (typeof window !== "undefined") throw new Error("~/lib/okto est réservé au serveur.");

export class OktoError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

async function call(capability: string, action: string, input: unknown): Promise<Response> {
  const url = process.env.OKTO_URL;
  const key = process.env.OKTO_KEY;
  if (!url || !key) throw new OktoError(500, "OKTO_URL / OKTO_KEY manquants dans l'environnement.");
  const res = await fetch(`${url}/${capability}/${action}`, {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify(input),
    cache: "no-store",
  });
  if (!res.ok) {
    let message = res.statusText;
    try {
      message = ((await res.json()) as { error?: string }).error ?? message;
    } catch {}
    throw new OktoError(res.status, message);
  }
  return res;
}

export const auth = {
  cookieName: "okto_session",

  /** Envoie un code si l'identifiant est admin (réponse identique sinon). */
  async start(identifier: string): Promise<void> {
    await call("auth", "start", { identifier });
  },

  /** Code reçu → jeton de session, ou null si le code est faux ou expiré. */
  async verify(identifier: string, code: string): Promise<{ token: string; expiresAt: string } | null> {
    try {
      const res = await call("auth", "verify", { identifier, code });
      return (await res.json()) as { token: string; expiresAt: string };
    } catch (e) {
      if (e instanceof OktoError && e.status === 401) return null;
      throw e;
    }
  },

  /** Vérifie un jeton de session localement (OKTO_SESSION_SECRET). */
  session(token: string | undefined | null): { identifier: string; expiresAt: Date } | null {
    const secret = process.env.OKTO_SESSION_SECRET;
    if (!token || !secret) return null;
    const [payload, mac] = token.split(".");
    if (!payload || !mac) return null;
    const expected = createHmac("sha256", secret).update(payload).digest("base64url");
    const [a, b] = [Buffer.from(mac), Buffer.from(expected)];
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const data = JSON.parse(Buffer.from(payload, "base64url").toString()) as { sub: string; exp: number };
    if (data.exp * 1000 < Date.now()) return null;
    return { identifier: data.sub, expiresAt: new Date(data.exp * 1000) };
  },
};
