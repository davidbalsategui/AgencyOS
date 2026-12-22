"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

/** Vuelve a pedir los datos de servidor cuando cambia el estado, sin recargar la página. */
export function LiveRefresh({ initial }: { initial: string }) {
  const router = useRouter();
  const current = useRef(initial);
  useEffect(() => {
    const source = new EventSource("/api/events");
    source.onmessage = (event) => {
      const next = JSON.stringify(JSON.parse(event.data));
      if (next === current.current) return;
      current.current = next;
      router.refresh();
    };
    return () => source.close();
  }, [router]);
  return null;
}
