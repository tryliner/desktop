import { isExtensionEnabled } from "./store";

export function extensionForCollection(id: string) {
  if (id.startsWith("discover:chart:")) return "charts";
  if (id.startsWith("discover:mood:")) return "moodPlaylists";
  if (id.startsWith("discover:genre:")) return "genrePlaylists";
  if (
    id.startsWith("daily-mix") ||
    id.startsWith("mix-") ||
    id.startsWith("daily_mix")
  )
    return "dailyMixes";
  return null;
}

export function extensionRouteAllowed(pathname: string, search: string) {
  let feature: string | null = null;
  if (pathname === "/library/local") feature = "localMusic";
  if (pathname === "/artist/discography") feature = "discography";
  if (pathname === "/collection")
    feature = extensionForCollection(
      new URLSearchParams(search).get("id") || "",
    );
  return !feature || isExtensionEnabled(feature);
}
