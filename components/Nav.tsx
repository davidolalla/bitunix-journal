"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  HandCoins,
  NotebookPen,
  Settings,
} from "lucide-react";

const links = [
  { href: "/", label: "Dashboard", icon: LayoutDashboard },
  { href: "/comisiones", label: "Comisiones", icon: HandCoins },
  { href: "/trades", label: "Trades", icon: NotebookPen },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];

export default function Nav() {
  const pathname = usePathname();

  const items = links.map(({ href, label, icon: Icon }) => {
    const active = href === "/" ? pathname === "/" : pathname.startsWith(href);
    return { href, label, Icon, active };
  });

  return (
    <>
      {/* Barra lateral (escritorio) */}
      <aside className="hidden md:flex w-56 shrink-0 border-r border-borderc bg-surface min-h-screen flex-col">
        <div className="px-5 py-6">
          <div className="text-lg font-bold tracking-tight">
            <span className="text-accent">Bitunix</span> Journal
          </div>
          <div className="text-xs text-muted mt-1">Trading + Partner</div>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {items.map(({ href, label, Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors ${
                active
                  ? "bg-surface-2 text-accent font-medium"
                  : "text-muted hover:text-foreground hover:bg-surface-2"
              }`}
            >
              <Icon size={17} />
              {label}
            </Link>
          ))}
        </nav>
      </aside>

      {/* Barra superior (móvil / tablet) */}
      <header className="md:hidden fixed top-0 inset-x-0 z-40 border-b border-borderc bg-surface">
        <div className="flex items-center justify-between px-4 py-3">
          <div className="font-bold">
            <span className="text-accent">Bitunix</span> Journal
          </div>
        </div>
        <nav className="flex gap-1 px-2 pb-2 overflow-x-auto">
          {items.map(({ href, label, Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm whitespace-nowrap transition-colors ${
                active
                  ? "bg-surface-2 text-accent font-medium"
                  : "text-muted hover:text-foreground"
              }`}
            >
              <Icon size={15} />
              {label}
            </Link>
          ))}
        </nav>
      </header>
    </>
  );
}
