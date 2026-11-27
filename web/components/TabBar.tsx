"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import clsx from "clsx";
import { BellRing, Briefcase, Inbox, Sparkles } from "lucide-react";
import { useSnapshot } from "@/lib/snapshot";
import { useLocalStore } from "@/lib/local-store";
import { doneStore, windowStore } from "@/lib/prefs";
import { buildBrief } from "@/lib/brief";
import { PAGER_EVENT, PAGER_TABS } from "@/components/TabPager";

/** On the pager, a tab tap glides the pages instead of loading a route (and re-tapping the open tab scrolls it up). */
function glideIfPager(e: React.MouseEvent, href: string) {
  const i = (PAGER_TABS as readonly string[]).indexOf(href);
  if (i < 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  if (!document.querySelector("[data-pager]")) return;
  e.preventDefault();
  window.dispatchEvent(new CustomEvent(PAGER_EVENT, { detail: i }));
}

const TABS = [
  { href: "/", label: "Brief", Icon: Inbox, match: (p: string) => p === "/" },
  { href: "/alerts", label: "Alerts", Icon: BellRing, match: (p: string) => p.startsWith("/alerts") },
  { href: "/portfolio", label: "Portfolio", Icon: Briefcase, match: (p: string) => p.startsWith("/portfolio") || p.startsWith("/company") },
];

function useRemaining(): number {
  const snap = useSnapshot();
  const [done] = useLocalStore(doneStore);
  const [hours] = useLocalStore(windowStore);
  if (snap.status !== "ready") return 0;
  const set = new Set(done);
  return buildBrief(snap.data.filings, snap.anchor, hours).worth.filter((f) => !set.has(f.id)).length;
}

/** usePathname is runtime URL data under Cache Components, so it streams in behind a Suspense boundary. */
export function TabBar() {
  return (
    <Suspense fallback={<Bar pathname={null} />}>
      <TabBarLive />
    </Suspense>
  );
}

function TabBarLive() {
  return <Bar pathname={usePathname() ?? "/"} />;
}

/**
 * A floating pill for the three inboxes, with a sliding indicator, and VERA's research orb raised beside it:
 * asking VERA about a company is the one action that is not a list.
 */
function Bar({ pathname }: { pathname: string | null }) {
  const remaining = useRemaining();
  const activeIdx = pathname == null ? -1 : TABS.findIndex((t) => t.match(pathname));
  const researchActive = pathname?.startsWith("/research") ?? false;
  return (
    <nav
      aria-label="Primary"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-30 mx-auto flex w-full max-w-[460px] items-end gap-2.5 px-3"
      style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom))" }}
    >
      {/* Content scrolls under the bar; fade it into the canvas so nothing reads through the gap beside the orb. */}
      <span
        aria-hidden
        className="absolute inset-x-0 bottom-0 -z-10 h-[calc(100%+28px)]"
        style={{ background: "linear-gradient(to bottom, transparent, var(--canvas) 34px)" }}
      />
      <ul className="tabbar pointer-events-auto relative grid h-[64px] flex-1 grid-cols-3 rounded-full p-[5px]">
        <span
          className="tab-ind"
          aria-hidden
          // While the pager moves, --pager-pos (0 = Brief … 3 = Research) drives the indicator so it tracks the finger;
          // past Portfolio it fades out as the Research orb takes over. Elsewhere the route decides.
          style={{
            width: "calc((100% - 10px) / 3)",
            transform: `translateX(calc(min(var(--pager-pos, ${Math.max(0, activeIdx)}), 2) * 100%))`,
            opacity: `clamp(0, calc(3 - var(--pager-pos, ${activeIdx < 0 ? 3 : activeIdx})), 1)`,
          }}
        />
        {TABS.map(({ href, label, Icon }, i) => {
          const active = i === activeIdx;
          const badge = href === "/" && remaining > 0;
          return (
            <li key={href} className="relative z-[1]">
              <Link
                href={href}
                onClick={(e) => glideIfPager(e, href)}
                aria-current={active ? "page" : undefined}
                aria-label={badge ? `${label}, ${remaining} to read` : undefined}
                className={clsx(
                  "press flex h-full flex-col items-center justify-center gap-0.5 rounded-full text-[11.5px] font-bold transition-colors",
                  active ? "text-[var(--seg-on-ink)]" : "text-ink-2 hover:text-ink",
                )}
              >
                <span className="relative">
                  <Icon size={20} strokeWidth={2} aria-hidden />
                  {badge && (
                    <span className="fig absolute -right-2.5 -top-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-loss px-1 text-[10.5px] font-extrabold text-white ring-2 ring-[var(--card)]">
                      {remaining}
                    </span>
                  )}
                </span>
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/research"
        onClick={(e) => glideIfPager(e, "/research")}
        aria-label="Research"
        aria-current={researchActive ? "page" : undefined}
        className={clsx(
          "press pointer-events-auto flex h-[68px] w-[68px] shrink-0 flex-col items-center justify-center gap-0.5 rounded-full bg-hero text-[10.5px] font-bold text-on-hero shadow-[var(--shadow-hero)]",
          researchActive && "ring-2 ring-lime ring-offset-2 ring-offset-[var(--canvas)]",
        )}
      >
        <Sparkles size={21} className="text-lime" aria-hidden />
        Research
      </Link>
    </nav>
  );
}
