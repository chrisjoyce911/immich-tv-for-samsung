import type { AlbumSortOrder } from "../domain/album-sort";

// The Albums screen's Sort choices, as the drop-down lists them.
export const albumSortLabels: Record<AlbumSortOrder, string> = {
  "most-photos": "Most photos",
  name: "Name A–Z",
  newest: "Newest photos",
  oldest: "Oldest photos",
  "recently-updated": "Recently updated"
};
