import type { Album } from "../domain/album";

// An album for tests: the fields a test gives, and Immich's empty values for
// the rest (no dates, no description, not shared).
export function testAlbum(fields: Partial<Album> & Pick<Album, "id">): Album {
  return {
    assetCount: 0,
    assetsUpdatedAt: null,
    description: "",
    endDate: null,
    name: "",
    shared: false,
    startDate: null,
    thumbnailAssetId: null,
    updatedAt: null,
    ...fields
  };
}
