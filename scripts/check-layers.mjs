import { readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const src = resolve("src");
const baselinePath = resolve("scripts/layers-baseline.json");
const update = process.argv.includes("--update");

const RANK = {
  shared: 0,
  languages: 0,
  assets: 0,
  entities: 1,
  features: 2,
  widgets: 3,
  pages: 4,
  app: 5,
};
const SLICED = new Set(["entities", "features", "widgets", "pages"]);

const importPattern =
  /(?:import|export)\s+(?:type\s+)?(?:[^'"]*?\sfrom\s+)?["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name))
      out.push(path);
  }
  return out;
}

function locate(file) {
  const parts = relative(src, file).replaceAll("\\", "/").split("/");
  const layer = parts[0] in RANK ? parts[0] : "app";
  const slice = SLICED.has(layer) ? `${layer}/${parts[1]}` : layer;
  return { layer, slice, parts };
}

function targetOf(file, spec) {
  if (spec.startsWith("@/")) return join(src, spec.slice(2).split("?")[0]);
  if (spec.startsWith(".")) return resolve(dirname(file), spec.split("?")[0]);
  return null;
}

function problemsOf(file) {
  const from = locate(file);
  const rel = relative(src, file).replaceAll("\\", "/");
  const found = [];
  const text = readFileSync(file, "utf8");
  for (const match of text.matchAll(importPattern)) {
    const spec = match[1] ?? match[2];
    const target = targetOf(file, spec);
    if (!target || !target.startsWith(src)) continue;
    const to = locate(target);
    if (!(to.layer in RANK) || !(from.layer in RANK)) continue;
    if (to.slice === from.slice) continue;
    const kinds = [];
    if (RANK[to.layer] > RANK[from.layer]) kinds.push("upward");
    else if (RANK[to.layer] === RANK[from.layer] && SLICED.has(to.layer))
      kinds.push("cross-slice");
    if (SLICED.has(to.layer) && to.parts.length > 2) kinds.push("deep");
    for (const kind of kinds) found.push(`${kind} ${rel} -> ${spec}`);
  }
  return found;
}

const current = [...new Set(walk(src).flatMap(problemsOf))].sort();

if (update) {
  writeFileSync(baselinePath, JSON.stringify(current, null, 2) + "\n");
  console.log(`Layer baseline written: ${current.length} known violations`);
  process.exit(0);
}

const baseline = new Set(JSON.parse(readFileSync(baselinePath, "utf8")));
const added = current.filter((line) => !baseline.has(line));
const fixed = [...baseline].filter((line) => !current.includes(line));
const counts = {};
for (const line of current) {
  const kind = line.split(" ")[0];
  counts[kind] = (counts[kind] ?? 0) + 1;
}

if (fixed.length > 0)
  console.log(
    `${fixed.length} known violations are gone, run pnpm layers:update to lower the baseline`,
  );
if (added.length > 0) {
  console.error("New layer violations:");
  for (const line of added) console.error(`  ${line}`);
  console.error(
    "Import a lower layer through its public index.ts, or move the code to the right layer",
  );
  process.exit(1);
}
console.log(
  `Layers ok: ${current.length} known violations (${Object.entries(counts)
    .map(([kind, n]) => `${kind} ${n}`)
    .join(", ")})`,
);
