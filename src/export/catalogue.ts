// Catalogue des projets du template (docs/catalogue.md) : l'auteur demande à y apparaître, depuis « Publier ». Le
// catalogue lit lui-même le projet publié et l'accepte s'il est accessible ; sinon il dit ce qui manque.
// Aussi : la liste de ses projets (accueil, bouton « Catalogue ») et son administration.

import { parseCard, type ProjectCard } from "../core/card.ts";

export type CatalogueAnswer = { accepted: true; reader: string | null; hidden: boolean } | { accepted: false; problems: string[] };

/** Paramètre unique : contourne un cache placé devant le catalogue (le plugin 1.1.1 l'interdit aussi lui-même). */
export const fresh = (): string => `_=${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const get = (o: unknown, k: string): unknown => (typeof o === "object" && o !== null ? Reflect.get(o, k) : undefined);

/** Demande au catalogue (adresse de son API) d'accueillir le projet publié à `url` (dossier du projet). */
export async function requestListing(catalogue: string, url: string): Promise<CatalogueAnswer> {
  let res: Response;
  try {
    res = await fetch(`${catalogue}requests`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ url }) });
  } catch {
    return { accepted: false, problems: ["Le catalogue ne répond pas : vérifiez la connexion, puis réessayez."] };
  }
  const raw: unknown = await res.json().catch(() => null);
  if (res.ok && get(raw, "status") === "accepted") {
    const project = get(raw, "project");
    const reader = get(project, "reader");
    return { accepted: true, reader: typeof reader === "string" && reader.startsWith("https://") ? reader : null, hidden: get(project, "hidden") === true };
  }
  const list = get(raw, "problems");
  const problems = Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(0, 10) : [];
  return { accepted: false, problems: problems.length ? problems : [`Le catalogue a refusé la demande (code ${res.status}).`] };
}

// ---------- projets du catalogue ----------

export interface CatalogueProject {
  id: string;
  url: string;
  /** Lien du projet dans le lecteur du template. */
  reader: string | null;
  name: string;
  card: ProjectCard | undefined;
  thumb: string | null;
  updatedAt: string;
  checkedAt: string;
  /** Administration seulement : masqué par l'administrateur, état et problèmes à la dernière vérification. */
  hidden: boolean;
  state: "ok" | "unreachable";
  problems: string[];
}

const str = (o: unknown, k: string): string => {
  const v = get(o, k);
  return typeof v === "string" ? v : "";
};
/** Adresse https (http seulement si l'appli l'est aussi, en développement) ; null sinon. */
const https = (v: string): string | null => (v.startsWith("https://") || (v.startsWith("http://") && typeof location !== "undefined" && location.protocol === "http:") ? v : null);

function parseProject(raw: unknown): CatalogueProject | null {
  const id = str(raw, "id");
  if (!/^[a-z0-9]{10}$/.test(id)) return null;
  const problems = get(raw, "problems");
  return {
    id,
    url: str(raw, "url"),
    reader: https(str(raw, "reader")),
    name: str(raw, "name") || "Sans titre",
    card: parseCard(get(raw, "card")),
    thumb: https(str(raw, "thumb")),
    updatedAt: str(raw, "updatedAt"),
    checkedAt: str(raw, "checkedAt"),
    hidden: get(raw, "hidden") === true,
    state: get(raw, "state") === "unreachable" ? "unreachable" : "ok",
    problems: Array.isArray(problems) ? problems.filter((x): x is string => typeof x === "string") : [],
  };
}

const projectsOf = (raw: unknown): CatalogueProject[] => {
  const list = get(raw, "projects");
  return Array.isArray(list) ? list.flatMap((p) => parseProject(p) ?? []) : [];
};

/** Projets accessibles du catalogue (les 100 plus récents) et leur nombre total. */
export async function listCatalogue(catalogue: string): Promise<{ projects: CatalogueProject[]; total: number }> {
  let res: Response;
  try {
    res = await fetch(`${catalogue}projects?per_page=100&${fresh()}`, { cache: "no-store" });
  } catch {
    throw new Error("Le catalogue ne répond pas : vérifiez la connexion.");
  }
  if (!res.ok) throw new Error(`Le catalogue ne répond pas (code ${res.status}).`);
  const raw: unknown = await res.json();
  const total = get(raw, "total");
  const projects = projectsOf(raw);
  return { projects, total: typeof total === "number" ? total : projects.length };
}

// ---------- administration (docs/catalogue.md, « Administration ») ----------
// Réservée au compte choisi dans les réglages du catalogue, avec un mot de passe d'application WordPress (révocable).
// Saisi par l'administrateur lui-même ; gardé en mémoire pour la session, ou sur cet appareil s'il le demande.

export interface CatalogueLogin {
  user: string;
  password: string;
}

const LOGIN_STORE = "ar:catalogue-admin:";
const session = new Map<string, CatalogueLogin>();

/** Identifiants de l'administrateur pour ce catalogue : ceux de la session, sinon ceux gardés sur cet appareil. */
export function savedLogin(catalogue: string): CatalogueLogin | null {
  const hit = session.get(catalogue);
  if (hit) return hit;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(LOGIN_STORE + catalogue) ?? "null");
    const user = str(raw, "user");
    const password = str(raw, "password");
    return user && password ? { user, password } : null;
  } catch {
    return null;
  }
}

export function rememberLogin(catalogue: string, login: CatalogueLogin, onDevice: boolean): void {
  session.set(catalogue, login);
  try {
    if (onDevice) localStorage.setItem(LOGIN_STORE + catalogue, JSON.stringify(login));
    else localStorage.removeItem(LOGIN_STORE + catalogue);
  } catch {
    // stockage indisponible : identifiants gardés pour la session seulement
  }
}

export function forgetLogin(catalogue: string): void {
  session.delete(catalogue);
  try {
    localStorage.removeItem(LOGIN_STORE + catalogue);
  } catch {
    // rien à effacer
  }
}

/** En-tête Authorization (Basic) en UTF-8 ; les espaces du mot de passe d'application sont acceptés par WordPress. */
function authHeader(l: CatalogueLogin): string {
  const bytes = new TextEncoder().encode(`${l.user}:${l.password}`);
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return `Basic ${btoa(bin)}`;
}

async function adminCall(catalogue: string, login: CatalogueLogin, path: string, init: RequestInit = {}): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(`${catalogue}admin/${path}${path.includes("?") ? "&" : "?"}${fresh()}`, {
      ...init,
      cache: "no-store",
      credentials: "omit",
      headers: { authorization: authHeader(login), ...(init.body ? { "content-type": "application/json" } : {}) },
    });
  } catch {
    throw new Error("Le catalogue ne répond pas : vérifiez la connexion.");
  }
  const raw: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const msg = str(raw, "message") || str(raw, "error");
    throw new Error(res.status === 401 || res.status === 403 ? msg || "Accès refusé." : msg || `Le catalogue a refusé l'action (code ${res.status}).`);
  }
  return raw;
}

/** Vérifie les identifiants ; rend le nom du compte. */
export async function adminLogin(catalogue: string, login: CatalogueLogin): Promise<string> {
  return str(await adminCall(catalogue, login, "me"), "name") || login.user;
}

/** Tous les projets du catalogue, masqués et plus accessibles compris. */
export async function adminProjects(catalogue: string, login: CatalogueLogin): Promise<CatalogueProject[]> {
  return projectsOf(await adminCall(catalogue, login, "projects"));
}

export async function adminAction(catalogue: string, login: CatalogueLogin, id: string, action: "hide" | "show" | "recheck"): Promise<CatalogueProject | null> {
  return parseProject(await adminCall(catalogue, login, `projects/${id}`, { method: "POST", body: JSON.stringify({ action }) }));
}

export async function adminDelete(catalogue: string, login: CatalogueLogin, id: string): Promise<void> {
  await adminCall(catalogue, login, `projects/${id}`, { method: "DELETE" });
}
