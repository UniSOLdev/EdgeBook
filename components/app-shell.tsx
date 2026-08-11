"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { BrandMark } from "@/components/brand";
import { signOutAction } from "@/lib/actions/auth";

const NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/plan", label: "Plan" },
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
    <div className="mx-auto flex min-h-dvh max-w-[1400px] flex-col lg:flex-row">
      <aside className="hidden w-60 shrink-0 flex-col gap-6 border-r border-[var(--eb-border)] bg-[rgba(7,11,16,0.55)] p-5 lg:flex">
        <BrandMark />
        <nav className="flex flex-col gap-0.5">
          {NAV.map((item) => {
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-md px-3 py-2 text-sm font-medium transition ${
                  active
                    ? "bg-sea/15 text-sea shadow-[inset_3px_0_0_0_var(--eb-sea)]"
                    : "text-slate hover:bg-mist hover:text-ink"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="mt-auto space-y-3 border-t border-[var(--eb-border)] pt-4">
          <p className="truncate text-xs text-slate">{email}</p>
          <form action={signOutAction}>
            <button type="submit" className="eb-btn-ghost w-full text-xs">
              Sign out
            </button>
          </form>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-[var(--eb-border)] px-4 py-3 lg:hidden">
          <BrandMark />
          <form action={signOutAction}>
            <button type="submit" className="text-xs font-semibold text-slate">
              Sign out
            </button>
          </form>
        </header>
        <main className="flex-1 px-3 py-4 pb-24 sm:px-5 md:px-6 md:py-6 lg:pb-8">{children}</main>
        <nav className="fixed inset-x-0 bottom-0 z-20 border-t border-[var(--eb-border)] bg-[rgba(7,11,16,0.92)] pb-safe backdrop-blur-md lg:hidden">
          <ul className="mx-auto grid max-w-2xl grid-cols-4 gap-0.5 px-1 py-2 text-[10px] sm:grid-cols-8">
            {NAV.map((item) => {
              const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className={`flex flex-col items-center rounded-md px-1 py-1.5 font-semibold ${
                      active ? "text-sea" : "text-slate"
                    }`}
                  >
                    <span className="truncate">{item.label}</span>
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
