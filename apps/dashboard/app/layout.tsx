import "@fontsource-variable/inter";
import "./globals.css";
import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Nav } from "@/components/Nav";
import { getPrefs } from "@/lib/server/prefs";

export const metadata: Metadata = {
  title: { default: "AgencyOS", template: "%s · AgencyOS" },
  description: "Panel local de AgencyOS",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const prefs = await getPrefs();
  return (
    <html lang="es" data-theme={prefs.theme} data-motion={prefs.animations && !prefs.reducedMotion ? "on" : "off"}>
      <body>
        <a href="#contenido" className="btn btn-primary sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-10">
          Saltar al contenido
        </a>
        <div className="min-h-dvh lg:flex">
          <Nav />
          <main id="contenido" tabIndex={-1} className="min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-7xl">
              {process.env.AGENCYOS_DEMO === "1" && (
                <p role="status" className="note mb-4">Simulación con datos ficticios. No hay agentes ejecutándose.</p>
              )}
              {children}
            </div>
          </main>
        </div>
      </body>
    </html>
  );
}
