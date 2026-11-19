import { rethrowIfAborted } from "./abort";
import type { SoundCloudApi } from "./api";
import { asArray, asRecord, type JsonRecord } from "./json";

/** A soundcloud answer that is not data: the http status (400 for an id that is not soundcloud's). */
export class SoundCloudCatalogError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "SoundCloudCatalogError";
  }
}

/** `id` when it parsed, else a 400 for `entity`. */
export function requireId(id: string | null, entity: string): string {
  if (!id)
    throw new SoundCloudCatalogError(`${entity} is not a SoundCloud id.`, 400);
  return id;
}

/** The json object of one api-v2 request. @throws SoundCloudCatalogError */
export async function getJson(
  api: SoundCloudApi,
  path: string,
  params: Record<string, string>,
  signal?: AbortSignal,
): Promise<JsonRecord> {
  const response = await api.request(path, params, { signal });
  if (!response.ok)
    throw new SoundCloudCatalogError(
      `SoundCloud ${path} failed.`,
      response.status,
    );
  const body = asRecord((await response.json()) as unknown);
  if (!body)
    throw new SoundCloudCatalogError(
      `SoundCloud ${path} returned no data.`,
      502,
    );
  return body;
}

/** The first page of a listing; a listing that fails is empty (the page around it still opens). */
export async function getCollection(
  api: SoundCloudApi,
  path: string,
  limit: string,
  signal?: AbortSignal,
): Promise<unknown[]> {
  try {
    return asArray(
      (await getJson(api, path, { limit, linked_partitioning: "1" }, signal))
        .collection,
    );
  } catch {
    rethrowIfAborted(signal);
    return [];
  }
}
