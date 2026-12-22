import agents from "@agencyos/shared/agents.json" with { type: "json" };
import skills from "@agencyos/shared/skills.json" with { type: "json" };
import { existsSync } from "node:fs";
import { join } from "node:path";
import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Empty, PageHeader } from "@/components/ui";
import { repoRoot } from "@/lib/server/agency";

export const metadata: Metadata = { title: "Skills" };

type Query = { q?: string; categoria?: string; especialista?: string };

export default async function Skills({ searchParams }: { searchParams: Promise<Query> }) {
  await connection();
  const { q = "", categoria = "", especialista = "" } = await searchParams;
  const names = new Map(agents.map((a) => [a.id, a.name]));
  const needle = q.trim().toLowerCase();
  const root = repoRoot();
  const rows = skills
    .filter((s) => (!needle || `${s.name} ${s.id} ${s.description}`.toLowerCase().includes(needle)) &&
      (!categoria || s.category === categoria) && (!especialista || s.agent === especialista))
    // Las rutas salen solo del registro versionado, nunca de la petición.
    .map((s) => ({ ...s, available: existsSync(join(/* turbopackIgnore: true */ root, s.path)) }));
  const categories = [...new Set(skills.map((s) => s.category))].sort();

  return (
    <>
      <PageHeader title="Skills" description={`${rows.length} de ${skills.length} registradas. Disponible significa que existe su SKILL.md.`} />
      <form className="card mb-4 flex flex-wrap items-end gap-3 p-4" key={`${q}|${categoria}|${especialista}`}>
        <div className="min-w-0 flex-1 basis-52">
          <label className="label" htmlFor="q">Buscar</label>
          <input className="input" type="search" id="q" name="q" defaultValue={q} maxLength={80} />
        </div>
        <div className="min-w-0 basis-44">
          <label className="label" htmlFor="categoria">Categoría</label>
          <select className="input" id="categoria" name="categoria" defaultValue={categoria}>
            <option value="">Todas</option>
            {categories.map((c) => <option key={c}>{c}</option>)}
          </select>
        </div>
        <div className="min-w-0 basis-44">
          <label className="label" htmlFor="especialista">Especialista</label>
          <select className="input" id="especialista" name="especialista" defaultValue={especialista}>
            <option value="">Todos</option>
            {agents.map((a) => <option key={a.id} value={a.id}>{a.name}</option>)}
          </select>
        </div>
        <button className="btn btn-primary">Filtrar</button>
        {(q || categoria || especialista) && <Link className="btn" href="/skills">Limpiar</Link>}
      </form>

      {rows.length === 0 ? <Empty href="/skills" cta="Quitar filtros">Ninguna skill coincide.</Empty> : (
        <ul className="card rows">
          {rows.map((s) => (
            <li key={s.id} className="p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-medium">{s.name}</h2>
                <span className={`badge ${s.available ? "text-success" : "text-danger"}`}>{s.available ? "Disponible" : "No disponible"}</span>
              </div>
              <p className="mt-1 text-sm">{s.description}</p>
              <p className="mt-1 text-sm text-muted">
                {names.get(s.agent)} · {s.category} · Procedencia:{" "}
                {s.origin === "local" ? "creada en AgencyOS" : `${s.origin.replace("https://github.com/", "")} (${s.license ?? "licencia sin indicar"})`}
                {" "}· v{s.version}
              </p>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
