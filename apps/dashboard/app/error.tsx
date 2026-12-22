"use client";

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div role="alert">
      <h1 className="text-2xl font-semibold">No se ha podido mostrar esta sección</h1>
      <p className="mt-2 text-muted">Revisa la consola donde se ejecuta el panel y vuelve a intentarlo.</p>
      <button type="button" className="btn btn-primary mt-4" onClick={reset}>Reintentar</button>
    </div>
  );
}
