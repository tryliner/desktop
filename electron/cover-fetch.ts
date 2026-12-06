const COVER_DOMAINS = [
  "sndcdn.com",
  "ytimg.com",
  "ggpht.com",
  "googleusercontent.com",
];
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10_000;
const IMAGE_TYPE = /^image\/(jpeg|png|webp|gif|avif)$/;

type Fetch = (url: string, init: { signal: AbortSignal }) => Promise<Response>;

export function isCoverUrl(raw: string): boolean {
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    return false;
  }
  return (
    url.protocol === "https:" &&
    !url.port &&
    !url.username &&
    COVER_DOMAINS.some(
      (domain) =>
        url.hostname === domain || url.hostname.endsWith(`.${domain}`),
    )
  );
}

export async function fetchCoverData(
  url: unknown,
  fetchImpl: Fetch,
): Promise<string | null> {
  if (typeof url !== "string" || !isCoverUrl(url)) return null;
  try {
    const response = await fetchImpl(url, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok || (response.url && !isCoverUrl(response.url))) {
      return null;
    }
    const type =
      response.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
    if (!IMAGE_TYPE.test(type)) return null;
    if (Number(response.headers.get("content-length") ?? 0) > MAX_BYTES) {
      return null;
    }
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length === 0 || body.length > MAX_BYTES) return null;
    return `data:${type};base64,${body.toString("base64")}`;
  } catch {
    return null;
  }
}
