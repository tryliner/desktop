import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";

const root = process.cwd();
const input = path.resolve(
  process.argv[2] || "release/extensions/win-unpacked",
);
const output = path.resolve(process.argv[3] || "release/extension-patch");
if (process.platform !== "win32")
  throw new Error("Build this Windows pack on Windows.");
for (const file of [
  "liner.exe",
  "resources/app.asar",
  "resources/extensions/install.ps1",
]) {
  if (!fs.existsSync(path.join(input, file)))
    throw new Error("Missing packaged file: " + file);
}
fs.mkdirSync(output, { recursive: true });
const pkg = JSON.parse(
  fs.readFileSync(path.join(root, "package.json"), "utf8"),
);
const info = {
  schemaVersion: 2,
  kind: "resources-patch",
  electronMajor: Number(
    JSON.parse(
      fs.readFileSync(
        path.join(root, "node_modules/electron/package.json"),
        "utf8",
      ),
    ).version.split(".")[0],
  ),
  id: "liner-feature-pack",
  name: "Liner feature pack",
  version: pkg.version,
  platform: "win32",
  arch: "x64",
};
fs.writeFileSync(
  path.join(input, "resources/liner-extension-pack.json"),
  JSON.stringify(info, null, 2),
);
const archive = "liner-feature-patch-" + pkg.version + "-win-x64.zip";
const archivePath = path.join(output, archive);
if (fs.existsSync(archivePath))
  throw new Error("Output already exists. Choose a new output directory.");
const staging = fs.mkdtempSync(path.join(os.tmpdir(), "liner-patch-package-"));
for (const name of [
  "app.asar",
  "app.asar.unpacked",
  "liner-extension-pack.json",
]) {
  const source = path.join(input, "resources", name);
  if (fs.existsSync(source))
    fs.cpSync(source, path.join(staging, name), { recursive: true });
}
fs.mkdirSync(path.join(staging, "extensions"));
fs.copyFileSync(
  path.join(root, "scripts/extensions/install.ps1"),
  path.join(staging, "extensions/install.ps1"),
);
const result = spawnSync(
  "powershell.exe",
  [
    "-NoProfile",
    "-Command",
    "Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:LINER_PACK_INPUT, $env:LINER_PACK_OUTPUT)",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      LINER_PACK_INPUT: staging,
      LINER_PACK_OUTPUT: archivePath,
    },
  },
);
if (
  path.dirname(staging) !== path.resolve(os.tmpdir()) ||
  !path.basename(staging).startsWith("liner-patch-package-")
)
  throw new Error("Invalid staging path.");
fs.rmSync(staging, { recursive: true, force: true });
if (result.status !== 0) throw new Error("Archive creation failed.");
const sha256 = createHash("sha256");
for await (const chunk of fs.createReadStream(archivePath))
  sha256.update(chunk);
fs.writeFileSync(
  path.join(output, "liner-pack.json"),
  JSON.stringify(
    {
      ...info,
      archive,
      size: fs.statSync(archivePath).size,
      sha256: sha256.digest("hex"),
    },
    null,
    2,
  ),
);
fs.copyFileSync(
  path.join(root, "scripts/extensions/install.ps1"),
  path.join(output, "install.ps1"),
);
console.log("Package, manifest and installer ready at " + output);
