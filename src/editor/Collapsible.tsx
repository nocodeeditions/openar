// Section qui se plie et se déplie d'un clic sur son titre ; l'état est gardé dans le navigateur.

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { usePref } from "./prefs.ts";

export function Collapsible({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  const [open, setOpen] = usePref(`open.${id}`, true);
  return (
    <section className="fold">
      <h3 className="section-title">
        <button type="button" className="fold__head" aria-expanded={open} onClick={() => setOpen(!open)}>
          <ChevronDown size={14} className={`fold__chev${open ? "" : " is-closed"}`} aria-hidden />
          {title}
        </button>
      </h3>
      {open ? children : null}
    </section>
  );
}
