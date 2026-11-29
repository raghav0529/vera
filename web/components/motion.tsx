"use client";

import clsx from "clsx";
import { X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";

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
  useLayoutEffect(() => {
    fmt.current = format;
  });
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

/** Apple's momentum projection (Designing Fluid Interfaces): where a release at `v` px/s comes to rest. */
const project = (v: number, rate = 0.998) => ((v / 1000) * rate) / (1 - rate);
/** Progressive resistance past a boundary: the further past it, the less the sheet follows. */
const rubberband = (over: number, dim: number, c = 0.55) => (over * dim * c) / (dim + c * Math.abs(over));
/** The sheet's live (presentation) offset, so a grab mid-animation starts from where it is on screen. */
const liveY = (el: HTMLElement) => new DOMMatrixReadOnly(getComputedStyle(el).transform).m42 || 0;

/**
 * Drag-to-dismiss for the sheet, tracked 1:1 from where it was grabbed. Starts from the grab strip at the top, or
 * from the content when it is scrolled to its top and the finger pulls down (after 10px of hysteresis, so taps
 * and links still work). On release the momentum is projected: past half the sheet's height it closes, carrying
 * the finger's speed; otherwise it settles back. Upward drags rubber-band.
 */
function useSheetDrag(ref: React.RefObject<HTMLDialogElement | null>, scroller: React.RefObject<HTMLDivElement | null>, dismiss: () => void) {
  useEffect(() => {
    const sheet = ref.current;
    const body = scroller.current;
    if (!sheet || !body) return;
    let startY = 0;
    let base = 0;
    let armed = false; // pointer is down and could become a drag
    let dragging = false;
    let fromContent = false;
    let hist: { y: number; t: number }[] = [];

    const set = (y: number) => {
      sheet.style.transform = `translateY(${y}px)`;
      sheet.style.setProperty("--drag", String(Math.max(0, Math.min(1, y / sheet.offsetHeight))));
    };
    const begin = (y: number, content: boolean) => {
      armed = true;
      dragging = false;
      fromContent = content;
      startY = y;
      hist = [{ y, t: performance.now() }];
    };
    const move = (y: number): boolean => {
      if (!armed) return false;
      const dy = y - startY;
      if (!dragging) {
        if (fromContent && (body.scrollTop > 0 || dy < 0)) return (armed = false);
        if (Math.abs(dy) < 10) return false;
        dragging = true;
        base = liveY(sheet); // interrupt from the on-screen value, never the target
        sheet.style.animation = "none";
        sheet.style.transition = "none";
        startY = y;
      }
      const raw = base + (y - startY);
      set(raw < 0 ? rubberband(raw, sheet.offsetHeight) : raw);
      hist.push({ y, t: performance.now() });
      if (hist.length > 6) hist.shift();
      return true;
    };
    const end = () => {
      if (!armed) return;
      armed = false;
      if (!dragging) return;
      dragging = false;
      const a = hist[0];
      const b = hist[hist.length - 1];
      const v = b.t > a.t ? ((b.y - a.y) / (b.t - a.t)) * 1000 : 0; // px/s
      const y = liveY(sheet);
      const h = sheet.offsetHeight;
      if (y + project(v) > h * 0.5) {
        // Exit the way it came, at the finger's speed (velocity handoff), or a quick fade under reduced motion.
        const ms = reducedMotion() ? 160 : Math.round(Math.min(320, Math.max(140, ((h - y) / Math.max(Math.abs(v), 600)) * 1000)));
        sheet.style.transition = reducedMotion() ? `opacity ${ms}ms ease-out` : `transform ${ms}ms cubic-bezier(0.25, 0.9, 0.3, 1)`;
        if (reducedMotion()) sheet.style.opacity = "0";
        else set(h);
        window.setTimeout(dismiss, ms);
      } else {
        sheet.style.transition = "transform 300ms cubic-bezier(0.2, 0.8, 0.2, 1)";
        set(0);
      }
    };

    const grip = sheet.querySelector<HTMLElement>("[data-sheet-grip]");
    const onGripDown = (e: PointerEvent) => {
      if ((e.target as HTMLElement).closest("button")) return;
      grip?.setPointerCapture(e.pointerId);
      begin(e.clientY, false);
    };
    const onGripMove = (e: PointerEvent) => void move(e.clientY);
    const onTouchStart = (e: TouchEvent) => begin(e.touches[0].clientY, true);
    const onTouchMove = (e: TouchEvent) => {
      if (move(e.touches[0].clientY) && e.cancelable) e.preventDefault(); // take over from native scroll at the top
    };
    grip?.addEventListener("pointerdown", onGripDown);
    grip?.addEventListener("pointermove", onGripMove);
    grip?.addEventListener("pointerup", end);
    grip?.addEventListener("pointercancel", end);
    body.addEventListener("touchstart", onTouchStart, { passive: true });
    body.addEventListener("touchmove", onTouchMove, { passive: false });
    body.addEventListener("touchend", end);
    body.addEventListener("touchcancel", end);
    return () => {
      grip?.removeEventListener("pointerdown", onGripDown);
      grip?.removeEventListener("pointermove", onGripMove);
      grip?.removeEventListener("pointerup", end);
      grip?.removeEventListener("pointercancel", end);
      body.removeEventListener("touchstart", onTouchStart);
      body.removeEventListener("touchmove", onTouchMove);
      body.removeEventListener("touchend", end);
      body.removeEventListener("touchcancel", end);
    };
  }, [ref, scroller, dismiss]);
}

function SheetBody({ onClose, label, children }: { onClose: () => void; label: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const scroller = useRef<HTMLDivElement>(null);
  const [closing, setClosing] = useState(false);
  const done = useRef(onClose);
  useLayoutEffect(() => {
    done.current = onClose;
  });

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  // A drag that ends past the threshold has already animated the sheet out: close at once.
  const dismissNow = useCallback(() => {
    ref.current?.close();
    done.current();
  }, []);
  useSheetDrag(ref, scroller, dismissNow);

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
        <div data-sheet-grip="" className="relative flex h-12 shrink-0 cursor-grab touch-none items-center justify-center active:cursor-grabbing">
          <span className="h-1 w-9 rounded-full bg-line-strong" aria-hidden />
          <button onClick={close} className="press absolute right-2 top-1 flex h-11 w-11 items-center justify-center rounded-lg text-ink-2 hover:bg-card-2 hover:text-ink" aria-label="Close">
            <X size={20} aria-hidden />
          </button>
        </div>
        <div ref={scroller} className="overflow-y-auto overscroll-contain px-5 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
          {children}
        </div>
      </div>
    </dialog>
  );
}
