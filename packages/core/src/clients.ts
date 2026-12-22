// Clientes: solo nombre comercial y sector. No se guardan personas ni datos de contacto.
import { all, type Context, now, one, run } from "./context.ts";
import { transaction } from "./db.ts";
import { assertOpen } from "./projects.ts";
import { AgencyError, assertId, type Client, text } from "./types.ts";

export const slugOf = (name: string): string =>
  name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 63)
    .replace(/^-+|-+$/g, "");

export function assertClient(ctx: Context, id: string): string {
  if (!one(ctx, "SELECT 1 FROM clients WHERE id = ?", assertId(id, "Cliente"))) {
    throw new AgencyError(`No existe el cliente "${id}"`);
  }
  return id;
}

export function createClient(ctx: Context, input: { name: string; sector?: string }): Client {
  const name = text(input.name, "El nombre", 120);
  const sector = input.sector?.trim() ? text(input.sector, "El sector", 80) : null;
  const id = assertId(slugOf(name), "Cliente");
  return transaction(ctx.db, () => {
    if (one(ctx, "SELECT 1 FROM clients WHERE id = ?", id)) throw new AgencyError(`Ya existe el cliente "${id}"`);
    const createdAt = now();
    run(ctx, "INSERT INTO clients (id, name, sector, created_at) VALUES (?, ?, ?, ?)", id, name, sector, createdAt);
    return { id, name, sector, createdAt, projects: 0 };
  });
}

export const listClients = (ctx: Context): Client[] =>
  all<Client>(ctx, `SELECT c.id, c.name, c.sector, c.created_at AS createdAt,
    (SELECT COUNT(*) FROM projects p WHERE p.client_id = c.id) AS projects FROM clients c ORDER BY c.name, c.id`);

export function assignClient(ctx: Context, projectId: string, clientId: string | null) {
  return transaction(ctx.db, () => {
    const project = assertOpen(ctx, projectId);
    if (clientId !== null) assertClient(ctx, clientId);
    run(ctx, "UPDATE projects SET client_id = ?, updated_at = ? WHERE id = ?", clientId, now(), project.id);
    return { ...project, clientId };
  });
}
