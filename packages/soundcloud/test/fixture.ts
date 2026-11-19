import { readFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";

/**
 * A recorded soundcloud api-v2 answer from test/fixtures (2026-11-04, trimmed: tracking params,
 * menus and long lists cut). Record a new one when youtube changes a shape the mappers read.
 */
export function fixture(name: string): unknown {
  return JSON.parse(
    gunzipSync(
      readFileSync(join(import.meta.dirname, "fixtures", `${name}.json.gz`)),
    ).toString(),
  );
}
