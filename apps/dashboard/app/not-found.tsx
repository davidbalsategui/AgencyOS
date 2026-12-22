import Link from "next/link";

export default function NotFound() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Página no encontrada</h1>
      <p className="mt-2 text-muted">El elemento no existe o ya no está disponible.</p>
      <Link href="/" className="btn btn-primary mt-4">Volver al inicio</Link>
    </>
  );
}
