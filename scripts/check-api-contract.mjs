// fails when src/shared/contracts/*.generated.ts differ from the api's contract/*.generated.ts,
// so the client never builds against a contract the api does not answer.
// LINER_API_DIR points at the api checkout and makes a difference fail (CI sets it);
// without it ../api is read and a difference only warns, that checkout may be on another branch.
// fix a difference with pnpm contract:sync
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const explicit = process.env.LINER_API_DIR?.trim();
const apiDir = resolve(explicit || "../api");

function readFromOriginMain(contractPath) {
  try {
    return execFileSync(
      "git",
      ["-C", apiDir, "show", `origin/main:${contractPath}`],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
  } catch {
    return null;
  }
}

function check(name) {
  const contractPath = `contract/${name}`;
  const ours = resolve("src/shared/contracts", name);
  let theirs = resolve(apiDir, contractPath);
  let theirsText = existsSync(theirs) ? readFileSync(theirs, "utf8") : null;
  if (theirsText === null && !explicit) {
    theirsText = readFromOriginMain(contractPath);
    theirs = `${apiDir} origin/main:${contractPath}`;
  }

  if (theirsText === null) {
    if (explicit) {
      console.error(`No contract at ${theirs}`);
      process.exit(1);
    }
    console.log(
      `No api contract at ${theirs}, check skipped (set LINER_API_DIR)`,
    );
    return;
  }

  const a = readFileSync(ours, "utf8").replace(/\r\n/g, "\n").split("\n");
  const b = theirsText.replace(/\r\n/g, "\n").split("\n");
  if (a.join("\n") === b.join("\n")) {
    console.log(`Contract equals ${theirs}`);
    return;
  }

  const line = a.findIndex((text, i) => text !== b[i]);
  const at = line === -1 ? Math.min(a.length, b.length) : line;
  const message = [
    `src/shared/contracts/${name} differs from ${theirs} at line ${at + 1}`,
    `  client: ${a[at] ?? "(end of file)"}`,
    `  api:    ${b[at] ?? "(end of file)"}`,
    "  run pnpm contract:sync",
  ].join("\n");
  if (explicit) {
    console.error(message);
    process.exit(1);
  }
  console.log(
    `${message}\n  (warning only, set LINER_API_DIR to make it fail)`,
  );
}

["api.generated.ts", "realtime.generated.ts"].forEach(check);
