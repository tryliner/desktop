import assert from "node:assert/strict";
import { test } from "node:test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const installer = fileURLToPath(new URL("./install.ps1", import.meta.url));
const windows = process.platform === "win32";
function powershell(args, options = {}) {
  return spawnSync(
    "powershell.exe",
    ["-NoProfile", "-ExecutionPolicy", "Bypass", ...args],
    {
      encoding: "utf8",
      timeout: 30000,
      windowsHide: true,
      ...options,
    },
  );
}

test(
  "installer patches resources, preserves the executable, supports reapply and restores",
  { skip: !windows },
  () => {
    const root = fs.mkdtempSync(
      path.join(os.tmpdir(), "liner-installer-test-"),
    );
    try {
      const installed = path.join(root, "Liner");
      const pack = path.join(root, "pack");
      const runtime = path.resolve("node_modules/electron/dist");
      fs.cpSync(runtime, installed, { recursive: true });
      fs.renameSync(
        path.join(installed, "electron.exe"),
        path.join(installed, "liner.exe"),
      );
      fs.mkdirSync(pack);
      fs.writeFileSync(
        path.join(installed, "resources/preserved.txt"),
        "custom resource",
      );
      const executableHash = createHash("sha256")
        .update(fs.readFileSync(path.join(installed, "liner.exe")))
        .digest("hex");
      fs.writeFileSync(path.join(installed, "resources/app.asar"), "original");
      fs.writeFileSync(
        path.join(installed, "Uninstall Liner.exe"),
        "uninstaller",
      );
      fs.writeFileSync(path.join(pack, "app.asar"), "updated");
      fs.writeFileSync(path.join(pack, "liner-extension-pack.json"), "{}");
      const archive = path.join(root, "pack.zip");
      const zipped = powershell(
        [
          "-Command",
          "Add-Type -AssemblyName System.IO.Compression.FileSystem; [IO.Compression.ZipFile]::CreateFromDirectory($env:TEST_PACK, $env:TEST_ZIP)",
        ],
        {
          env: { ...process.env, TEST_PACK: pack, TEST_ZIP: archive },
        },
      );
      assert.equal(zipped.status, 0, zipped.stderr);
      const manifestPath = path.join(root, "manifest.json");
      const manifest = {
        schemaVersion: 2,
        kind: "resources-patch",
        electronMajor: Number(
          JSON.parse(
            fs.readFileSync("node_modules/electron/package.json", "utf8"),
          ).version.split(".")[0],
        ),
        id: "liner-feature-pack",
        name: "Test",
        version: "1",
        platform: "win32",
        arch: "x64",
        archive: "pack.zip",
        size: fs.statSync(archive).size,
        sha256: createHash("sha256")
          .update(fs.readFileSync(archive))
          .digest("hex"),
      };
      const run = (action, input = "") =>
        powershell(
          [
            "-File",
            installer,
            "-LinerPath",
            installed,
            "-ManifestUrl",
            manifestPath,
            "-Action",
            action,
            "-NoLaunch",
          ],
          { input },
        );
      fs.writeFileSync(
        manifestPath,
        JSON.stringify({ ...manifest, sha256: "0".repeat(64) }),
      );
      const rejected = run("install", "INSTALL\n\n");
      assert.equal(rejected.status, 1, rejected.stdout);
      assert.equal(
        fs.readFileSync(path.join(installed, "resources/app.asar"), "utf8"),
        "original",
      );
      fs.writeFileSync(manifestPath, JSON.stringify(manifest));
      const applied = run("install", "INSTALL\n\n");
      assert.equal(applied.status, 0, applied.stdout + applied.stderr);
      assert.equal(
        fs.readFileSync(path.join(installed, "resources/app.asar"), "utf8"),
        "updated",
      );
      assert.equal(
        fs.readFileSync(path.join(installed, "Uninstall Liner.exe"), "utf8"),
        "uninstaller",
      );
      assert.equal(
        createHash("sha256")
          .update(fs.readFileSync(path.join(installed, "liner.exe")))
          .digest("hex"),
        executableHash,
      );
      assert.equal(
        fs.readFileSync(
          path.join(installed, "resources/preserved.txt"),
          "utf8",
        ),
        "custom resource",
      );
      const second = run("install", "INSTALL\n\n");
      assert.equal(second.status, 0, second.stdout + second.stderr);
      assert.equal(
        fs.readFileSync(
          path.join(installed, "resources.liner-backup/app.asar"),
          "utf8",
        ),
        "original",
      );
      const restored = run("restore");
      assert.equal(restored.status, 0, restored.stdout + restored.stderr);
      assert.equal(
        fs.readFileSync(path.join(installed, "resources/app.asar"), "utf8"),
        "original",
      );
      const archiveEdit = powershell(
        [
          "-Command",
          "Add-Type -AssemblyName System.IO.Compression.FileSystem; $zip=[IO.Compression.ZipFile]::Open($env:TEST_ZIP,'Update'); $zip.CreateEntry('../escaped.txt') | Out-Null; $zip.Dispose()",
        ],
        { env: { ...process.env, TEST_ZIP: archive } },
      );
      assert.equal(archiveEdit.status, 0, archiveEdit.stderr);
      manifest.size = fs.statSync(archive).size;
      manifest.sha256 = createHash("sha256")
        .update(fs.readFileSync(archive))
        .digest("hex");
      fs.writeFileSync(manifestPath, JSON.stringify(manifest));
      const unsafe = run("install", "INSTALL\n\n");
      assert.equal(unsafe.status, 1, unsafe.stdout);
      assert.match(unsafe.stdout, /unsafe path/);
      assert.equal(
        fs.readFileSync(path.join(installed, "resources/app.asar"), "utf8"),
        "original",
      );
    } finally {
      assert.equal(path.dirname(root), path.resolve(os.tmpdir()));
      assert.ok(path.basename(root).startsWith("liner-installer-test-"));
      fs.rmSync(root, { recursive: true, force: true });
    }
  },
);
