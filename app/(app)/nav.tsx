"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

const NAV = [
  ["/dashboard", "Dashboard"], ["/people", "People"], ["/messages", "Messages"],
  ["/pipeline", "Pipeline"], ["/meetings", "Meetings"], ["/settings", "Settings"],
] as const;

export function Nav({ counts, inbox }: { counts: Record<string, number>; inbox: boolean }) {
  const path = usePathname();
  const items = inbox ? [...NAV.slice(0, 3), ["/inbox", "Test inbox"] as const, ...NAV.slice(3)] : NAV;
  return (
    <nav className="flex gap-1 overflow-x-auto md:flex-col" aria-label="Main">
      {items.map(([href, label]) => {
        const on = path === href || path.startsWith(href + "/");
        return (
          <Link key={href} href={href} aria-current={on ? "page" : undefined}
            className={`flex items-center justify-between gap-3 rounded-lg border-2 px-3 py-1.5 text-[15px] font-bold whitespace-nowrap transition-colors ${on ? "border-aubergine bg-marigold text-aubergine shadow-[3px_3px_0_var(--color-aubergine)]" : "border-transparent text-haldi hover:border-haldi/30"}`}>
            {label}
            {!!counts[href] && <span className="min-w-6 rounded-full border-2 border-aubergine bg-rani px-1.5 text-center text-xs leading-5 text-white tabular-nums">{counts[href]}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
