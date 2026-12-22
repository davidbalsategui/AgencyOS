"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { subscribeLive } from "@/lib/live";

/** Vuelve a pedir los datos de servidor cuando cambia el estado, sin recargar la página. */
export function LiveRefresh({ initial }: { initial: string }) {
  const router = useRouter();
  const current = useRef(initial);
  useEffect(() => subscribeLive({
    state: (state) => {
      const next = JSON.stringify(state);
      if (next === current.current) return;
      current.current = next;
      router.refresh();
    },
  }), [router]);
  return null;
}
