// Version de l'appli et nouveautés : lues dans CHANGELOG.md puis CHANGELOG-0.1-0.19.md (les premières versions,
// mises à part pour alléger le fichier ; intégrés à la construction), affichées en pied de page de l'accueil. Le
// numéro affiché est celui de la première entrée du CHANGELOG (bumpé avec package.json).

import { History } from "lucide-react";
import { type ReactNode, useState } from "react";
import changelogOld from "../../CHANGELOG-0.1-0.19.md?raw";
import changelog from "../../CHANGELOG.md?raw";
import "./changelog.css";
import { Modal } from "./ui.tsx";

interface Item {
  text: string;
  children: string[];
}
interface Release {
  version: string;
  date: string;
  intro: string[];
  items: Item[];
}

/** Lecture du CHANGELOG : titres « ## version — date », paragraphes, listes à puces sur deux niveaux. */
export function parseChangelog(md: string): Release[] {
  const releases: Release[] = [];
  let item: Item | null = null;
  let child = false;
  for (const raw of md.split("\n")) {
    const line = raw.trimEnd();
    const head = /^## (\S+)(?:\s+—\s+(.+))?$/.exec(line);
    if (head) {
      releases.push({ version: head[1] ?? "", date: head[2] ?? "", intro: [], items: [] });
      item = null;
      continue;
    }
    const r = releases.at(-1);
    if (!r || line.startsWith("# ")) continue;
    if (!line.trim()) {
      item = null;
      continue;
    }
    const top = /^- (.*)$/.exec(line);
    const sub = /^ {2}- (.*)$/.exec(line);
    if (top) {
      item = { text: top[1] ?? "", children: [] };
      child = false;
      r.items.push(item);
    } else if (sub && item) {
      item.children.push(sub[1] ?? "");
      child = true;
    } else if (item) {
      // Suite d'une puce sur la ligne suivante (texte indenté).
      const last = item.children.length - 1;
      if (child && last >= 0) item.children[last] = `${item.children[last] ?? ""} ${line.trim()}`;
      else item.text = `${item.text} ${line.trim()}`;
    } else {
      const last = r.intro.length - 1;
      if (last >= 0 && raw.startsWith(" ")) r.intro[last] = `${r.intro[last] ?? ""} ${line.trim()}`;
      else r.intro.push(line.trim());
    }
  }
  return releases;
}

/** Gras (**…**) et code (`…`) ; le reste en texte brut (jamais de HTML). */
function inline(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`)/).map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) return <strong key={i}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) return <code key={i}>{part.slice(1, -1)}</code>;
    return part;
  });
}

const RELEASES = parseChangelog(`${changelog}\n${changelogOld}`);
export const APP_VERSION = RELEASES[0]?.version ?? "?";

function ChangelogDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal open={open} onClose={onClose} title="Nouveautés">
      <div className="changelog">
        {RELEASES.map((r) => (
          <section key={r.version} className="changelog__release">
            <h3>
              {r.version}
              {r.date ? <span className="muted small"> · {r.date}</span> : null}
            </h3>
            {r.intro.map((p) => (
              <p key={p}>{inline(p)}</p>
            ))}
            <ul>
              {r.items.map((it) => (
                <li key={it.text}>
                  {inline(it.text)}
                  {it.children.length ? (
                    <ul>
                      {it.children.map((c) => (
                        <li key={c}>{inline(c)}</li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onClose}>
          Fermer
        </button>
      </div>
    </Modal>
  );
}

/** Pied de page : numéro de version et lien vers les nouveautés. */
export function VersionFooter() {
  const [open, setOpen] = useState(false);
  return (
    <footer className="app-footer">
      <span>Version {APP_VERSION}</span>
      <span aria-hidden>·</span>
      <button type="button" className="app-footer__link" onClick={() => setOpen(true)}>
        <History size={14} /> Nouveautés
      </button>
      <ChangelogDialog open={open} onClose={() => setOpen(false)} />
    </footer>
  );
}
