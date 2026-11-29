"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Suspense } from "react";
import clsx from "clsx";
import { BellRing, Briefcase, FileSearch, Inbox } from "lucide-react";
import { useSnapshot } from "@/lib/snapshot";
import { useLocalStore } from "@/lib/local-store";
import { doneStore, windowStore } from "@/lib/prefs";
import { buildBrief } from "@/lib/brief";
import { PAGER_EVENT, PAGER_TABS } from "@/components/TabPager";

/** On the pager, a tab tap glides the pages instead of loading a route (and re-tapping the open tab scrolls it up). */
function glideIfPager(e: React.MouseEvent, href: string) {
  const i = (PAGER_TABS as readonly string[]).indexOf(href);
  if (i < 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.button !== 0) return;
  // Only when the pager is actually on screen: a hidden, cached pager (after navigating to a detail page) must not
  // swallow the tap, or the tab bar goes dead there.
  if (!document.documentElement.hasAttribute("data-pager-on")) return;
  e.preventDefault();
  window.dispatchEvent(new CustomEvent(PAGER_EVENT, { detail: i }));
}

const TABS = [
  { href: "/", label: "Brief", Icon: Inbox, match: (p: string) => p === "/" },
  { href: "/alerts", label: "Alerts", Icon: BellRing, match: (p: string) => p.startsWith("/alerts") },
  { href: "/portfolio", label: "Portfolio", Icon: Briefcase, match: (p: string) => p.startsWith("/portfolio") || p.startsWith("/company") },
  { href: "/research", label: "Research", Icon: FileSearch, match: (p: string) => p.startsWith("/research") },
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
 * The tab bar, docked to the bottom of the column: four equal tabs, the current one in ink blue with a 2px rule
 * along its top edge. While the pager moves, --pager-pos (0 = Brief … 3 = Research) drives the rule so it tracks
 * the finger; elsewhere the route decides.
 */
function Bar({ pathname }: { pathname: string | null }) {
  const remaining = useRemaining();
  const activeIdx = pathname == null ? -1 : TABS.findIndex((t) => t.match(pathname));
  return (
    <nav aria-label="Primary" className="tabbar fixed inset-x-0 bottom-0 z-30 mx-auto w-full max-w-[var(--col)]" style={{ paddingBottom: "env(safe-area-inset-bottom)" }}>
      <ul className="relative grid h-[3.75rem] grid-cols-4">
        <span
          className="tab-ind"
          aria-hidden
          style={{
            width: "25%",
            transform: `translateX(calc(var(--pager-pos, ${Math.max(0, activeIdx)}) * 100%))`,
            opacity: activeIdx < 0 ? 0 : 1,
          }}
        />
        {TABS.map(({ href, label, Icon }, i) => {
          const active = i === activeIdx;
          const badge = href === "/" && remaining > 0;
          return (
            <li key={href}>
              <Link
                href={href}
                onClick={(e) => glideIfPager(e, href)}
                aria-current={active ? "page" : undefined}
                aria-label={badge ? `${label}, ${remaining} to read` : undefined}
                className={clsx(
                  "flex h-full flex-col items-center justify-center gap-0.5 text-meta font-medium transition-colors",
                  active ? "text-accent" : "text-ink-2 hover:text-ink",
                )}
              >
                <span className="relative">
                  <Icon size={22} strokeWidth={active ? 2.1 : 1.7} aria-hidden />
                  {badge && (
                    <span className="fig absolute -right-3 -top-1.5 flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full bg-accent px-1 text-[0.6875rem] font-semibold text-accent-ink ring-2 ring-[var(--card)]">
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
    </nav>
  );
}
