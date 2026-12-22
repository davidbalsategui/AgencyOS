import type { Metadata } from "next";
import { OfficeLive } from "@/components/office/OfficeLive";
import { PageHeader } from "@/components/ui";
import { withAgency } from "@/lib/server/agency";
import { getPrefs } from "@/lib/server/prefs";
import { officeAgents } from "@/lib/server/state";

export const metadata: Metadata = { title: "Oficina virtual" };

export default async function OfficePage() {
  const prefs = await getPrefs();
  return (
    <>
      <PageHeader
        title="Oficina virtual"
        description="«Declarado» sale de las tareas registradas; «observado», de señales recientes de Claude Code."
      />
      <OfficeLive
        agents={withAgency(officeAgents)}
        reducedMotion={prefs.reducedMotion || !prefs.animations}
        showLabels={prefs.officeLabels}
      />
    </>
  );
}
