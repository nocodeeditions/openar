// Catalogue des projets du template (docs/catalogue.md) : l'auteur demande à y apparaître, depuis « Publier ». Le
// catalogue lit lui-même le projet publié et l'accepte s'il est accessible ; sinon il dit ce qui manque.

export type CatalogueAnswer = { accepted: true; reader: string | null; hidden: boolean } | { accepted: false; problems: string[] };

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
