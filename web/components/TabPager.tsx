"use client";

import { useLayoutEffect, useRef, type ComponentType } from "react";
import { BriefView } from "@/components/brief/BriefView";
import { AlertsView } from "@/components/alerts/AlertsView";
import { PortfolioView } from "@/components/portfolio/PortfolioView";
import { ResearchHome } from "@/components/research/ResearchHome";

/** The four top-level tabs, in tab-bar order. They live side by side in one pager so a swipe drags real pages. */
export const PAGER_TABS = ["/", "/alerts", "/portfolio", "/research"] as const;
const PANELS: { label: string; title: string; View: ComponentType }[] = [
  { label: "Brief", title: "VERA", View: BriefView },
  { label: "Alerts", title: "Alerts · VERA", View: AlertsView },
  { label: "Portfolio", title: "Portfolio · VERA", View: PortfolioView },
  { label: "Research", title: "Research · VERA", View: ResearchHome },
];

/** Event the tab bar fires instead of navigating when the pager is on screen: detail = tab index. */
export const PAGER_EVENT = "vera:tab";

/** How many pagers are on screen (normally 0 or 1; briefly 2 while one tab route replaces another). */
let onScreen = 0;
const tabIndex = (path: string) => (PAGER_TABS as readonly string[]).indexOf(path);

/**
 * Native horizontal scroll-snap: the browser tracks the finger 1:1 with real momentum, so mid-swipe you see half of
 * each page. Each panel scrolls vertically on its own and keeps its place. The URL, title and tab bar follow the
 * page that settles; tab taps and browser back/forward glide the pager instead of reloading a route.
 */
export function TabPager({ initial }: { initial: number }) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const root = document.documentElement;
    const panels = [...el.children] as HTMLElement[];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const width = () => el.clientWidth || 1;

    // After a back navigation the URL can name a different tab than the page that rendered us; the URL wins.
    const fromUrl = tabIndex(location.pathname);
    let settled = fromUrl >= 0 ? fromUrl : initial;

    const markActive = (i: number) =>
      panels.forEach((p, j) => {
        p.inert = j !== i; // off-screen pages leave the tab order and the accessibility tree
        p.toggleAttribute("data-active", j === i);
      });

    el.scrollLeft = settled * width();
    markActive(settled);
    root.style.setProperty("--pager-pos", String(settled));
    el.dataset.ready = "1";
    // Mark the pager as on screen. With Cache Components, Next keeps a page we navigated away from mounted but hidden
    // (display: none) and runs its effect cleanups, so this flag, not the pager's presence in the DOM, is the truth.
    onScreen += 1;
    root.setAttribute("data-pager-on", "");

    let timer: ReturnType<typeof setTimeout> | undefined;
    const settle = () => {
      root.removeAttribute("data-pager-moving");
      const i = Math.round(el.scrollLeft / width());
      if (i === settled || i < 0 || i >= PANELS.length) return;
      settled = i;
      markActive(i);
      document.title = PANELS[i].title;
      if (location.pathname !== PAGER_TABS[i]) window.history.pushState(null, "", PAGER_TABS[i]);
    };
    const onScroll = () => {
      root.style.setProperty("--pager-pos", (el.scrollLeft / width()).toFixed(4));
      root.setAttribute("data-pager-moving", "");
      clearTimeout(timer);
      timer = setTimeout(settle, 120);
    };
    const glide = (i: number) => {
      // Un-inert the target first so it is painted live as it slides in.
      panels[i]?.removeAttribute("inert");
      el.scrollTo({ left: i * width(), behavior: reduce ? "auto" : "smooth" });
    };
    const onTab = (e: Event) => {
      const i = (e as CustomEvent<number>).detail;
      if (i === settled) panels[i]?.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" }); // tap again: to top
      else glide(i);
    };
    const onPop = () => {
      const i = tabIndex(location.pathname);
      if (i >= 0 && i !== settled) glide(i);
    };
    const onResize = () => { el.scrollLeft = settled * width(); };

    // Chrome turns a sideways drag past the first or last page into history back/forward, and no overscroll-behavior
    // value stops it on a nested scroller (measured with swipecheck.mjs). So cancel only that case: a gesture that is
    // clearly horizontal and pushes outward at an end. Vertical scrolling and normal swipes are untouched.
    let x0 = 0, y0 = 0, axis: "x" | "y" | null = null;
    const onTouchStart = (e: TouchEvent) => {
      const t = e.touches[0];
      x0 = t.clientX; y0 = t.clientY; axis = null;
    };
    const onTouchMove = (e: TouchEvent) => {
      if (axis === "y" || e.touches.length !== 1) return;
      const t = e.touches[0];
      const dx = t.clientX - x0, dy = t.clientY - y0;
      if (!axis && (Math.abs(dx) > 6 || Math.abs(dy) > 6)) axis = Math.abs(dx) > Math.abs(dy) ? "x" : "y";
      if (axis !== "x" || !e.cancelable) return;
      const max = el.scrollWidth - el.clientWidth;
      if ((dx > 0 && el.scrollLeft <= 0) || (dx < 0 && el.scrollLeft >= max - 1)) e.preventDefault();
    };

    el.addEventListener("touchstart", onTouchStart, { passive: true });
    el.addEventListener("touchmove", onTouchMove, { passive: false });
    el.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener(PAGER_EVENT, onTab);
    window.addEventListener("popstate", onPop);
    window.addEventListener("resize", onResize);
    return () => {
      clearTimeout(timer);
      el.removeEventListener("touchstart", onTouchStart);
      el.removeEventListener("touchmove", onTouchMove);
      el.removeEventListener("scroll", onScroll);
      window.removeEventListener(PAGER_EVENT, onTab);
      window.removeEventListener("popstate", onPop);
      window.removeEventListener("resize", onResize);
      root.style.removeProperty("--pager-pos");
      root.removeAttribute("data-pager-moving");
      // Each tab route has its own (cached) pager, so one can show before another's cleanup runs: count them.
      onScreen = Math.max(0, onScreen - 1);
      if (onScreen === 0) root.removeAttribute("data-pager-on");
    };
  }, [initial]);

  return (
    <div ref={ref} className="pager" data-pager="" data-ready={initial === 0 ? "1" : undefined}>
      {PANELS.map(({ label, View }) => (
        <section key={label} aria-label={label} className="pager-panel">
          <View />
        </section>
      ))}
    </div>
  );
}
