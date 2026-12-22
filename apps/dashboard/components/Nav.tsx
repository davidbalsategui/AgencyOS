"use client";

import {
  Activity, Bot, Building2, ClipboardList, FolderKanban, Gauge, House, Menu, Settings, ShieldCheck, Sparkles, Users, X,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

const ITEMS = [
  ["/", "Inicio", House], ["/oficina", "Oficina virtual", Building2], ["/proyectos", "Proyectos", FolderKanban],
  ["/clientes", "Clientes", Users], ["/tareas", "Tareas", ClipboardList], ["/agentes", "Agentes", Bot],
  ["/skills", "Skills", Sparkles], ["/revisiones", "Revisiones", ShieldCheck], ["/actividad", "Actividad", Activity],
  ["/consumo", "Consumo", Gauge], ["/configuracion", "Configuración", Settings],
] as const;

export function Nav() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [path]);

  return (
    <div
      className="border-b border-line bg-sidebar lg:sticky lg:top-0 lg:h-dvh lg:w-56 lg:shrink-0 lg:overflow-y-auto lg:border-r lg:border-b-0"
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
    >
      <div className="flex items-center justify-between px-4 py-3">
        <Link href="/" className="font-semibold tracking-tight">AgencyOS</Link>
        <button type="button" className="btn lg:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>
          {open ? <X size={18} aria-hidden="true" /> : <Menu size={18} aria-hidden="true" />}
          Menú
        </button>
      </div>
      <nav id="menu" aria-label="Principal" className={`${open ? "block" : "hidden"} px-2 pb-3 lg:block`}>
        <ul>
          {ITEMS.map(([href, label, Icon]) => {
            const active = href === "/" ? path === "/" : path.startsWith(href);
            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={`flex items-center gap-3 rounded-md border-l-2 px-3 py-2 text-sm ${
                    active ? "border-primary bg-card font-medium" : "border-transparent text-muted hover:text-text"
                  }`}
                >
                  <Icon size={18} aria-hidden="true" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </div>
  );
}
