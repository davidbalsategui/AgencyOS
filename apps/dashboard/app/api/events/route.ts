import { withAgency } from "@/lib/server/agency";
import { liveState } from "@/lib/server/state";

export const dynamic = "force-dynamic";

const POLL_MS = 2500;

/** SSE: emite el estado solo cuando cambia; los comentarios mantienen viva la conexión. */
export function GET(request: Request) {
  const encoder = new TextEncoder();
  let timer: ReturnType<typeof setInterval> | undefined;
  const stop = () => clearInterval(timer);

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let last = "";
      let idle = 0;
      const send = (chunk: string) => controller.enqueue(encoder.encode(chunk));
      const tick = () => {
        try {
          const next = JSON.stringify(withAgency(liveState));
          if (next !== last) {
            send(`data: ${(last = next)}\n\n`);
            idle = 0;
          } else if (++idle >= 6) {
            send(": ping\n\n");
            idle = 0;
          }
        } catch (error) {
          console.error(error);
        }
      };
      request.signal.addEventListener("abort", () => {
        stop();
        try {
          controller.close();
        } catch {
          // Ya cerrada por el cliente.
        }
      }, { once: true });
      if (request.signal.aborted) return;
      send("retry: 5000\n\n");
      tick();
      timer = setInterval(tick, POLL_MS);
    },
    cancel: stop,
  });

  return new Response(stream, {
    headers: { "content-type": "text/event-stream; charset=utf-8", "cache-control": "no-cache, no-transform" },
  });
}
