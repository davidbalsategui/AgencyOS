import { notFound } from "next/navigation";

/** Un identificador inexistente o mal formado se convierte en 404, sin detallar el error. */
export function orNotFound<T>(read: () => T): T {
  try {
    return read();
  } catch (error) {
    if (error instanceof Error && error.name === "AgencyError") notFound();
    throw error;
  }
}
