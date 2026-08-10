"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/brand";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/plan", label: "Plan Trade" },
  { href: "/strategies", label: "Strategies" },
  { href: "/bots", label: "Bots" },
  { href: "/journal", label: "Journal" },
  { href: "/analytics", label: "Analytics" },
  { href: "/learn", label: "Learn" },
  { href: "/settings", label: "Settings" },
];

export function AppShell({
  children,
  email,
}: {
  children: React.ReactNode;
  email?: string | null;
}) {
  const pathname = usePathname();

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col md:flex-row">
      <aside className="hidden w-56 shrink-0 flex-col gap-6 border-r border-ink/8 p-5 md:flex">
        <BrandMark />
        <nav className="flex flex-col gap-1">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  active ? "bg-sea text-foam" : "text-slate hover:bg-mist"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <p className="mt-auto text-xs text-slate">{email}</p>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-ink/8 px-4 py-3 md:hidden">
          <BrandMark />
          <span className="text-xs text-slate">Education · Manual V1</span>
        </header>
        <main className="flex-1 px-4 py-5 pb-24 md:px-8 md:pb-8">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-ink/10 bg-foam/95 pb-safe backdrop-blur md:hidden">
          <ul className="mx-auto grid max-w-lg grid-cols-4 gap-0.5 px-1 py-2 text-[10px] sm:grid-cols-8">
            {NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`flex flex-col items-center rounded-md px-1 py-1 font-semibold ${
                      active ? "text-sea" : "text-slate"
                    }`}
                  >
                    <span className="truncate">{item.label.split(" ")[0]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
