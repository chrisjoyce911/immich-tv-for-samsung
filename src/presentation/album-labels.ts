import type { Album } from "../domain/album";

// An album's household-facing name. Immich allows an album without a name;
// it keeps a neutral label, and naming it stays in Immich.
export function formatAlbumName(album: Pick<Album, "name">): string {
  return album.name.trim() || "Untitled album";
}
