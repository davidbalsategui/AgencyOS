// Comprueba el resultado compilado: enlaces internos, anclas, encabezado, alt y noindex de la demo.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = "dist";
const files = readdirSync(root, { recursive: true }).map(String).filter((f) => f.endsWith(".html"));
const errors = [];
const target = (path) => {
  const file = join(root, decodeURIComponent(path));
  return existsSync(file) && statSync(file).isDirectory() ? join(file, "index.html") : file;
};

for (const name of files) {
  const file = join(root, name);
  const html = readFileSync(file, "utf8");
  const fail = (message) => errors.push(`${name}: ${message}`);
  const ids = (source) => new Set([...source.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  if ((html.match(/<h1[\s>]/g) ?? []).length !== 1) fail("debe tener un único h1");
  if (/<img(?![^>]*\salt=)[^>]*>/.test(html)) fail("imagen sin alt");
  if (html.includes('method="dialog"') && !/content="noindex, nofollow"/.test(html)) fail("demo indexable");
  const urls = [...html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map((m) => m[1]);
  for (const set of html.matchAll(/\ssrcset="([^"]+)"/g)) urls.push(...set[1].split(",").map((s) => s.trim().split(" ")[0]));
  for (const url of urls) {
    if (/^(https?:|mailto:|tel:|data:)/.test(url)) continue;
    const [path, hash] = url.split("#");
    const dest = path ? target(path) : file;
    if (!url || !existsSync(dest)) fail(`enlace roto: "${url}"`);
    else if (hash && !ids(readFileSync(dest, "utf8")).has(hash)) fail(`ancla inexistente: "${url}"`);
  }
}

if (!files.length) errors.push("no hay páginas compiladas");
console.log(errors.length ? errors.join("\n") : `Verificadas ${files.length} páginas sin errores.`);
process.exitCode = errors.length ? 1 : 0;
