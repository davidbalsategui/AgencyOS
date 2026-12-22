// npm run website -- <create|resume|check|review> ...
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";
import { openAgency } from "@agencyos/core";
import { createWebsite, resumeWebsite } from "./generate.ts";
import { checkWebsite, requestWebsiteReview } from "./validate.ts";

const USAGE = `Uso: npm run website -- <orden>
  create --intake <encargo.json>
  resume <proyecto> [--intake <encargo.json>]
  check <proyecto>
  review <proyecto>`;

try {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: { intake: { type: "string" } } });
  const [command, id] = positionals;
  const input = values.intake ? JSON.parse(readFileSync(values.intake, "utf8")) : undefined;
  const needId = () => id ?? (() => { throw new Error(USAGE); })();
  const agency = openAgency({ root: process.env.AGENCYOS_HOME || undefined });
  try {
    if (command === "create" || command === "resume") {
      const result = command === "create" ? createWebsite(agency, input) : resumeWebsite(agency, needId(), input);
      console.log(`Proyecto ${result.projectId}: projects/${result.projectId}/website/`);
      for (const t of result.tasks) console.log(`${t.id}  ${t.stage}  ${t.agentId}  ${t.status}${t.ready ? "  lista" : ""}`);
    } else if (command === "check") {
      const problems = checkWebsite(agency, needId());
      console.log(problems.length ? `- ${problems.join("\n- ")}` : "Validación correcta.");
      process.exitCode = problems.length ? 1 : 0;
    } else if (command === "review") {
      const review = requestWebsiteReview(agency, needId());
      console.log(`Revisión ${review.id} (${review.status}): projects/${id}/reviews/${review.id}/request.md`);
    } else {
      console.log(USAGE);
      process.exitCode = 1;
    }
  } finally {
    agency.close();
  }
} catch (error) {
  console.error(`Error: ${(error as Error).message}`);
  process.exitCode = 1;
}
