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
  { href: "/", label: "Resumen", icon: LayoutDashboard },
  { href: "/comisiones", label: "Comisiones", icon: HandCoins },
  { href: "/trades", label: "Trades", icon: NotebookPen },
  { href: "/ajustes", label: "Ajustes", icon: Settings },
];

export default function Nav() {
  const pathname = usePathname();
  if (pathname === "/login") return null;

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

      {/* Móvil: marca arriba + barra de pestañas abajo (patrón app nativa) */}
      <header
        className="md:hidden fixed top-0 inset-x-0 z-40 border-b border-borderc bg-surface/95 backdrop-blur"
        style={{ paddingTop: "env(safe-area-inset-top)" }}
      >
        <div className="px-4 py-3 font-bold text-base">
          <span className="text-accent">Bitunix</span> Journal
        </div>
      </header>

      <nav
        className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-borderc bg-surface/95 backdrop-blur"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
      >
        <div className="grid grid-cols-4">
          {items.map(({ href, label, Icon, active }) => (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium transition-colors ${
                active ? "text-accent" : "text-muted"
              }`}
            >
              <Icon size={21} strokeWidth={active ? 2.4 : 1.8} />
              {label}
            </Link>
          ))}
        </div>
      </nav>
    </>
  );
}
