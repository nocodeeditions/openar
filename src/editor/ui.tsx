// Petits composants d'interface partagés (champs, interrupteurs, fenêtres de confirmation).

import { ChevronDown } from "lucide-react";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field__label">{label}</span>
      {children}
      {hint ? <span className="field__hint">{hint}</span> : null}
    </label>
  );
}

/** Champ texte validé à la sortie du champ ou avec Entrée. */
export function TextInput({ value, onChange, placeholder, maxLength }: { value: string; onChange: (v: string) => void; placeholder?: string; maxLength?: number }) {
  const [draft, setDraft] = useState(value);
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setDraft(value);
  }
  const commit = () => {
    if (draft !== value) onChange(draft);
  };
  return (
    <input
      className="input"
      value={draft}
      placeholder={placeholder}
      maxLength={maxLength}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
        if (e.key === "Escape") setDraft(value);
      }}
    />
  );
}

/** Nombre avec unité ; la molette et les flèches changent la valeur par pas. */
export function NumberInput({
  value,
  onChange,
  step = 1,
  min,
  max,
  unit,
  digits = 2,
}: {
  value: number;
  onChange: (v: number) => void;
  step?: number;
  min?: number;
  max?: number;
  unit?: string;
  digits?: number;
}) {
  const fmt = (v: number) => String(Number(v.toFixed(digits)));
  const [draft, setDraft] = useState(fmt(value));
  const [prev, setPrev] = useState(value);
  if (prev !== value) {
    setPrev(value);
    setDraft(fmt(value));
  }
  const clamp = (v: number) => Math.min(max ?? Infinity, Math.max(min ?? -Infinity, v));
  const commit = (raw: string) => {
    const v = Number(raw.replace(",", "."));
    if (Number.isFinite(v) && clamp(v) !== value) onChange(clamp(v));
    else setDraft(fmt(value));
  };
  return (
    <span className="num">
      <input
        className="input num__input"
        inputMode="decimal"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={(e) => commit(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "ArrowUp" || e.key === "ArrowDown") {
            e.preventDefault();
            const v = clamp(value + (e.key === "ArrowUp" ? step : -step) * (e.shiftKey ? 10 : 1));
            onChange(Number(v.toFixed(digits)));
          }
        }}
      />
      {unit ? <span className="num__unit">{unit}</span> : null}
    </span>
  );
}

export function Vec3Input({ value, onChange, step, unit, digits, labels = ["X", "Y", "Z"] }: { value: readonly [number, number, number]; onChange: (v: [number, number, number]) => void; step?: number; unit?: string; digits?: number; labels?: readonly [string, string, string] }) {
  const set = (i: 0 | 1 | 2, v: number) => {
    const next: [number, number, number] = [value[0], value[1], value[2]];
    next[i] = v;
    onChange(next);
  };
  return (
    <div className="vec3">
      {([0, 1, 2] as const).map((i) => (
        <span key={i} className="vec3__item">
          <span className={`vec3__axis vec3__axis--${i}`}>{labels[i]}</span>
          <NumberInput value={value[i]} step={step} unit={unit} digits={digits} onChange={(v) => set(i, v)} />
        </span>
      ))}
    </div>
  );
}

/**
 * Logique commune aux déroulants personnalisés : position fixe (évite le découpage par les panneaux scrollables),
 * fermeture au clic extérieur et à Échap.
 */
function useDropdown() {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number; width: number } | null>(null);
  const btnRef = useRef<HTMLButtonElement>(null);
  const toggle = () => {
    if (open) { setOpen(false); return; }
    const r = btnRef.current?.getBoundingClientRect();
    if (!r) return;
    const listH = 280;
    const spaceBelow = window.innerHeight - r.bottom;
    const top = spaceBelow >= 120 ? r.bottom + 2 : r.top - listH - 2;
    const left = Math.min(r.left, window.innerWidth - Math.max(r.width, 180) - 8);
    setPos({ top, left, width: r.width });
    setOpen(true);
  };
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!btnRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", esc);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", esc);
    };
  }, [open]);
  return { open, pos, btnRef, toggle, close: () => setOpen(false) };
}

/** Déroulant avec valeur courante — remplace le \<select\> natif, suit le thème de l'appli. */
export function Select<T extends string | number>({ value, options, onChange }: { value: T; options: readonly { value: T; label: string }[]; onChange: (v: T) => void }) {
  const { open, pos, btnRef, toggle, close } = useDropdown();
  const current = options.find((o) => o.value === value);
  return (
    <div className="select">
      <button ref={btnRef} type="button" className="select__btn input" onClick={toggle} aria-haspopup="listbox" aria-expanded={open}>
        <span className="select__label">{current?.label ?? "—"}</span>
        <ChevronDown size={14} className={`select__chev${open ? " is-open" : ""}`} />
      </button>
      {open && pos ? (
        <div
          className="select__list"
          role="listbox"
          style={{ top: pos.top, left: pos.left, minWidth: pos.width }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {options.map((o) => (
            <button
              key={String(o.value)}
              type="button"
              role="option"
              aria-selected={o.value === value}
              className={`select__opt${o.value === value ? " is-on" : ""}`}
              onClick={() => { onChange(o.value); close(); }}
            >
              {o.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Bouton déroulant de commandes (ajouter un déclencheur, une action…) : sans valeur courante,
 * déclenche un callback à la sélection. Passe une className pour hériter du style du bouton parent.
 */
export function DropdownMenu<T extends string>({
  label,
  options,
  onSelect,
  className,
}: {
  label: ReactNode;
  options: readonly { value: T; label: string }[];
  onSelect: (v: T) => void;
  className?: string;
}) {
  const { open, pos, btnRef, toggle, close } = useDropdown();
  return (
    <div className={className}>
      <button ref={btnRef} type="button" onClick={toggle} aria-haspopup="menu" aria-expanded={open}>
        {label}
        <ChevronDown size={12} className={`select__chev${open ? " is-open" : ""}`} />
      </button>
      {open && pos ? (
        <div
          className="select__list"
          role="menu"
          style={{ top: pos.top, left: pos.left, minWidth: pos.width }}
          onPointerDown={(e) => e.stopPropagation()}
        >
          {options.map((o) => (
            <button
              key={o.value}
              type="button"
              role="menuitem"
              className="select__opt"
              onClick={() => { onSelect(o.value); close(); }}
            >
              {o.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export function Toggle({ checked, onChange, label }: { checked: boolean; onChange: (v: boolean) => void; label: string }) {
  const id = useId();
  return (
    <label className="toggle" htmlFor={id}>
      <input id={id} type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="toggle__track" aria-hidden />
      <span>{label}</span>
    </label>
  );
}

export function Segmented<T extends string>({ value, options, onChange }: { value: T; options: readonly { value: T; label: string; icon?: ReactNode }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} className={o.value === value ? "is-on" : ""} onClick={() => onChange(o.value)}>
          {o.icon}
          <span>{o.label}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * Fenêtre modale native (<dialog>) : centrée, fermée par Échap. Une fenêtre peut s'ouvrir par-dessus une autre
 * (Installer un plugin dans Réglages) : React fait remonter l'événement « close » de la fenêtre du dessus jusqu'à
 * celle du dessous, d'où le test sur la cible, pour que chacune ne réagisse qu'à sa propre fermeture. Et l'événement
 * « close » arrive un peu après la fermeture : si la fenêtre a été rouverte entre-temps (aide rouverte aussitôt par la
 * touche ?), cet événement en retard est ignoré.
 */
export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title: string; children: ReactNode; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`modal${wide ? " modal--wide" : ""}`}
      onClose={(e) => {
        if (e.target === e.currentTarget && !e.currentTarget.open) onClose();
      }}
      onClick={(e) => e.target === ref.current && onClose()}
    >
      <div className="modal__body">
        <h2 className="modal__title">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}

export function Confirm({ open, title, message, confirmLabel, danger, onConfirm, onCancel }: { open: boolean; title: string; message: string; confirmLabel: string; danger?: boolean; onConfirm: () => void; onCancel: () => void }) {
  return (
    <Modal open={open} onClose={onCancel} title={title}>
      <p className="muted">{message}</p>
      <div className="modal__actions">
        <button type="button" className="btn btn--ghost" onClick={onCancel}>
          Annuler
        </button>
        <button type="button" className={`btn ${danger ? "btn--danger" : "btn--primary"}`} onClick={onConfirm}>
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
