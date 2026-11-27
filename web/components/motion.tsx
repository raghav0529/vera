"use client";

import clsx from "clsx";
import { X } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

function reducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * A figure that counts up to its value (ease-out, ~0.8 s) when it first appears or changes.
 * Writes straight to the text node so React's tree stays untouched; screen readers get the final value.
 */
export function CountUp({
  value,
  format,
  duration = 800,
  className,
}: {
  value: number;
  format: (n: number) => string;
  duration?: number;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const prev = useRef<number | null>(null);
  const fmt = useRef(format);
  fmt.current = format;
  useLayoutEffect(() => {
    const node = ref.current?.firstChild;
    const from = prev.current ?? 0;
    prev.current = value;
    if (!node || from === value || !Number.isFinite(value) || reducedMotion()) return;
    const t0 = performance.now();
    let raf = 0;
    node.nodeValue = fmt.current(from);
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / duration);
      const e = 1 - Math.pow(1 - p, 3);
      node.nodeValue = fmt.current(p < 1 ? from + (value - from) * e : value);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      node.nodeValue = fmt.current(value);
    };
  }, [value, duration]);
  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  );
}

/** Text that arrives word by word, the way an assistant streams an answer. */
export function WordFade({ text, step = 26, max = 1500, className }: { text: string; step?: number; max?: number; className?: string }) {
  let w = 0;
  return (
    <span className={className}>
      {text.split(/(\s+)/).map((part, i) =>
        /^\s+$/.test(part) || part === "" ? (
          part
        ) : (
          <span key={i} className="word" style={{ animationDelay: `${Math.min(max, w++ * step)}ms` }}>
            {part}
          </span>
        ),
      )}
    </span>
  );
}

/** VERA's research orb. `live` while it is reading. Decorative. */
export function Orb({ size = 40, live = false, className }: { size?: number; live?: boolean; className?: string }) {
  return (
    <span className={clsx("orb", live && "live", className)} style={{ width: size, height: size }} aria-hidden>
      {live && <i />}
    </span>
  );
}

/** Height + opacity expansion. Collapsed content stays in the DOM but is inert. */
export function Expand({ open, id, children, className }: { open: boolean; id?: string; children: ReactNode; className?: string }) {
  return (
    <div className="expand" data-open={open} id={id} inert={!open}>
      <div className={className}>{children}</div>
    </div>
  );
}

/**
 * Bottom sheet on a native modal <dialog>: focus is trapped and restored, Esc closes, the page behind is
 * inert and blurred. Mounted only while open; slides down before it unmounts.
 */
export function Sheet({ open, onClose, label, children }: { open: boolean; onClose: () => void; label: string; children: ReactNode }) {
  if (!open) return null;
  return (
    <SheetBody onClose={onClose} label={label}>
      {children}
    </SheetBody>
  );
}

function SheetBody({ onClose, label, children }: { onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [closing, setClosing] = useState(false);
  const done = useRef(onClose);
  done.current = onClose;

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  useEffect(() => {
    if (!closing) return;
    const t = setTimeout(
      () => {
        ref.current?.close();
        done.current();
      },
      reducedMotion() ? 0 : 210,
    );
    return () => clearTimeout(t);
  }, [closing]);

  const close = () => setClosing(true);

  return (
    <dialog
      ref={ref}
      className="sheet"
      aria-label={label}
      data-closing={closing}
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="flex max-h-[88dvh] flex-col">
        <div className="relative flex h-12 shrink-0 items-center justify-center">
          <span className="h-1.5 w-10 rounded-full bg-line" aria-hidden />
          <button onClick={close} className="press absolute right-2 top-1 flex h-11 w-11 items-center justify-center rounded-full text-ink-2 hover:bg-card-2 hover:text-ink" aria-label="Close">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div className="overflow-y-auto overscroll-contain px-5 pb-[calc(24px+env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </dialog>
  );
}
