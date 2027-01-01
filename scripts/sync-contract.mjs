// copies the api's generated contracts (contract/*.generated.ts) into the client.
// LINER_API_DIR points at the api checkout, ../api by default
import { copyFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const apiDir = resolve(process.env.LINER_API_DIR ?? "../api");

for (const name of ["api.generated.ts", "realtime.generated.ts"]) {
  const source = resolve(apiDir, "contract", name);
  if (!existsSync(source)) {
    console.error(
      `No contract at ${source}, set LINER_API_DIR to the api checkout`,
    );
    process.exit(1);
  }
  copyFileSync(source, resolve("src/shared/contracts", name));
  console.log(`Contract copied from ${source}`);
}
