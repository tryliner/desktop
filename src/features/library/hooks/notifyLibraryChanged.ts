import { refreshPlaylists } from "@/entities/playlist";

export function notifyLibraryChanged() {
  void refreshPlaylists();
  window.dispatchEvent(new Event("library:changed"));
}
