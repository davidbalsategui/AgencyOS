import { withAgency } from "@/lib/server/agency";
import { liveState } from "@/lib/server/state";

export const dynamic = "force-dynamic";

export function GET() {
  try {
    return Response.json(withAgency(liveState), { headers: { "cache-control": "no-store" } });
  } catch (error) {
    console.error(error);
    return Response.json({ error: "Estado no disponible" }, { status: 503 });
  }
}
