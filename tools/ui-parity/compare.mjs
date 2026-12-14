import assert from "node:assert/strict";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const [, , directory] = process.argv;
const read = async (engine) =>
  JSON.parse(await readFile(join(directory, engine + ".json"), "utf8"));
const [electron, gpui] = await Promise.all([read("electron"), read("gpui")]);
assert.equal(gpui.scene, electron.scene);
assert.equal(gpui.theme, electron.theme);
assert.deepEqual(gpui.viewport, electron.viewport);
assert.deepEqual(
  Object.keys(gpui.regions).sort(),
  Object.keys(electron.regions).sort(),
);

const tolerance = 0.5;
const fields = ["x", "y", "width", "height"];
const regions = {};
let largestDelta = 0;
for (const [region, reference] of Object.entries(electron.regions)) {
  const candidate = gpui.regions[region];
  const delta = Object.fromEntries(
    fields.map((field) => {
      assert.ok(
        Number.isFinite(reference[field]) && Number.isFinite(candidate[field]),
        region + "." + field,
      );
      const difference = candidate[field] - reference[field];
      largestDelta = Math.max(largestDelta, Math.abs(difference));
      return [field, difference];
    }),
  );
  regions[region] = { reference, candidate, delta };
}

const report = {
  scene: electron.scene,
  viewport: electron.viewport,
  tolerance,
  largestDelta,
  regions,
};
await writeFile(
  join(directory, "geometry-diff.json"),
  JSON.stringify(report, null, 2) + "\n",
);
console.table(
  Object.fromEntries(
    Object.entries(regions).map(([name, { delta }]) => [name, delta]),
  ),
);
assert.ok(
  largestDelta <= tolerance,
  `Maximum geometry delta ${largestDelta}px exceeds ${tolerance}px`,
);
