import { app } from "electron";
import fs from "node:fs";
import path from "node:path";
import catalog from "../src/shared/extensions/catalog.json";

const marker = path.join(process.resourcesPath, "liner-extension-pack.json");
const preferences = path.join(
  app.getPath("userData"),
  "extension-preferences.json",
);
function read(file: string): {
  selectionRevision?: string;
  enabledFeatures?: unknown;
} {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch {
    return {};
  }
}
const installed = read(marker);
const saved = read(preferences);
const selection =
  saved.selectionRevision === installed.selectionRevision &&
  Array.isArray(saved.enabledFeatures)
    ? saved.enabledFeatures
    : installed.enabledFeatures;
export const enabledExtensions = catalog
  .filter(({ id }) => !Array.isArray(selection) || selection.includes(id))
  .map(({ id }) => id);
export const extensionEnabled = (id: string) => enabledExtensions.includes(id);

export function saveExtensionSelection(value: unknown) {
  if (
    !Array.isArray(value) ||
    value.some(
      (id) => typeof id !== "string" || !catalog.some((item) => item.id === id),
    )
  ) {
    throw new Error("Invalid extension selection.");
  }
  const temporary = preferences + ".tmp";
  fs.writeFileSync(
    temporary,
    JSON.stringify({
      selectionRevision: installed.selectionRevision,
      enabledFeatures: [...new Set(value)],
    }),
  );
  fs.renameSync(temporary, preferences);
}
