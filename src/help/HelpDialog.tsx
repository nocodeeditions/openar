// Aide intégrée : une fenêtre avec le sommaire à gauche (menu déroulant sur téléphone) et la page à droite.
// Elle s'ouvre de partout avec openHelp(page) : carte « Aide » de l'accueil, bouton « ? » de l'éditeur, liens « ? »
// des panneaux et des fenêtres. Une seule fenêtre (HelpHost), montée dans App.tsx.

import { ChevronLeft, ChevronRight, CircleHelp } from "lucide-react";
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
import { Modal } from "../editor/ui.tsx";
import "./help.css";
import { type Block, type List, parseInline, parseMarkdown } from "./markdown.ts";
import { findHelpPage, HELP_PAGES, type HelpPageId } from "./pages.ts";

const HELP_EVENT = "ar-help";
/** Dernière page lue : rouverte par le bouton « ? » de l'éditeur et la carte de l'accueil. */
let lastPage: HelpPageId = "demarrer";
function rememberPage(id: HelpPageId): void {
  lastPage = id;
}

/** Ouvre l'aide sur une page (sans page : la dernière lue, ou « Démarrer »). */
export function openHelp(page?: HelpPageId): void {
  window.dispatchEvent(new CustomEvent(HELP_EVENT, { detail: page ?? lastPage }));
}

function Text({ text, go }: { text: string; go: (id: string) => void }) {
  return (
    <>
      {parseInline(text).map((p, i) => {
        if (p.kind === "strong") return <strong key={i}>{p.text}</strong>;
        if (p.kind === "code") return <code key={i}>{p.text}</code>;
        if (p.kind === "link") {
          return (
            <button key={i} type="button" className="help__link" onClick={() => go(p.page)}>
              {p.text}
            </button>
          );
        }
        return <Fragment key={i}>{p.text}</Fragment>;
      })}
    </>
  );
}

function ListView({ list, go }: { list: List; go: (id: string) => void }) {
  const items = list.items.map((it, i) => (
    <li key={i}>
      <Text text={it.text} go={go} />
      {it.children ? <ListView list={it.children} go={go} /> : null}
    </li>
  ));
  return list.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
}

function BlockView({ b, go }: { b: Block; go: (id: string) => void }): ReactNode {
  switch (b.kind) {
    case "heading":
      if (b.level === 1) return null; // le titre de la page est affiché au-dessus
      return b.level === 2 ? (
        <h3>
          <Text text={b.text} go={go} />
        </h3>
      ) : (
        <h4>
          <Text text={b.text} go={go} />
        </h4>
      );
    case "paragraph":
      return (
        <p>
          <Text text={b.text} go={go} />
        </p>
      );
    case "list":
      return <ListView list={b.list} go={go} />;
    case "table":
      return (
        <div className="help__table">
          <table>
            <thead>
              <tr>
                {b.head.map((c, i) => (
                  <th key={i}>
                    <Text text={c} go={go} />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {b.rows.map((r, i) => (
                <tr key={i}>
                  {r.map((c, j) => (
                    <td key={j}>
                      <Text text={c} go={go} />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "rule":
      return <hr />;
  }
}

/** La fenêtre d'aide, à monter une seule fois (App.tsx). */
export function HelpHost() {
  const [open, setOpen] = useState(false);
  const [pageId, setPageId] = useState<HelpPageId>(lastPage);
  const article = useRef<HTMLDivElement>(null);

  const go = (id: string) => {
    const p = findHelpPage(id);
    if (p) setPageId(p.id);
  };

  useEffect(() => {
    const on = (e: Event) => {
      if (e instanceof CustomEvent && typeof e.detail === "string") {
        const p = findHelpPage(e.detail);
        if (p) setPageId(p.id);
        setOpen(true);
      }
    };
    window.addEventListener(HELP_EVENT, on);
    return () => window.removeEventListener(HELP_EVENT, on);
  }, []);

  // Nouvelle page : on revient en haut, et on la retient pour la prochaine ouverture.
  useEffect(() => {
    rememberPage(pageId);
    article.current?.scrollTo({ top: 0 });
  }, [pageId, open]);

  const index = Math.max(
    0,
    HELP_PAGES.findIndex((p) => p.id === pageId),
  );
  const page = HELP_PAGES[index] ?? HELP_PAGES[0];
  const prev = HELP_PAGES[index - 1];
  const next = HELP_PAGES[index + 1];
  const blocks = page ? parseMarkdown(page.md) : [];

  return (
    <Modal open={open} onClose={() => setOpen(false)} title="Aide" wide>
      <div className="help">
        <nav className="help__nav" aria-label="Sommaire de l'aide">
          <ol>
            {HELP_PAGES.map((p) => (
              <li key={p.id}>
                <button type="button" className={p.id === page?.id ? "is-on" : ""} aria-current={p.id === page?.id ? "page" : undefined} onClick={() => go(p.id)}>
                  {p.title}
                </button>
              </li>
            ))}
          </ol>
        </nav>
        <select className="input help__select" aria-label="Page de l'aide" value={page?.id} onChange={(e) => go(e.target.value)}>
          {HELP_PAGES.map((p, i) => (
            <option key={p.id} value={p.id}>
              {i + 1}. {p.title}
            </option>
          ))}
        </select>
        <article className="help__page" ref={article}>
          <h3 className="help__title">{page?.title}</h3>
          {blocks.map((b, i) => (
            <BlockView key={i} b={b} go={go} />
          ))}
        </article>
      </div>
      <div className="modal__actions help__actions">
        <button type="button" className="btn btn--ghost" aria-label="Page précédente" disabled={!prev} onClick={() => prev && go(prev.id)}>
          <ChevronLeft size={16} /> <span>Précédent</span>
        </button>
        <button type="button" className="btn btn--ghost" aria-label="Page suivante" disabled={!next} onClick={() => next && go(next.id)}>
          <span>Suivant</span> <ChevronRight size={16} />
        </button>
        <span className="spacer" />
        <button type="button" className="btn btn--primary" onClick={() => setOpen(false)}>
          Fermer
        </button>
      </div>
    </Modal>
  );
}

/** Petit bouton « ? » qui ouvre l'aide sur une page ; `text` : bouton avec le mot « Aide ». */
export function HelpLink({ page, text }: { page: HelpPageId; text?: boolean }) {
  const title = findHelpPage(page)?.title ?? "Aide";
  if (text) {
    return (
      <button type="button" className="btn btn--ghost" onClick={() => openHelp(page)} title={`Aide : ${title}`}>
        <CircleHelp size={16} /> Aide
      </button>
    );
  }
  return (
    <button type="button" className="icon-btn help-link" aria-label={`Aide : ${title}`} title={`Aide : ${title}`} onClick={() => openHelp(page)}>
      <CircleHelp size={16} />
    </button>
  );
}
