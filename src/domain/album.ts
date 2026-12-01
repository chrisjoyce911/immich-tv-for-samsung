export type Album = {
  assetCount: number;
  // The newest time Immich changed one of the album's assets, or null when
  // Immich doesn't say (ISO date-time).
  assetsUpdatedAt: string | null;
  // The album's own description in Immich, or "" when it has none.
  description: string;
  // The local calendar dates of the album's newest and oldest photos
  // ("2024-03-05"), or null for an empty album.
  endDate: string | null;
  id: string;
  name: string;
  // The album is shared with other Immich users.
  shared: boolean;
  startDate: string | null;
  thumbnailAssetId: string | null;
  // When Immich last changed the album itself (ISO date-time), or null.
  updatedAt: string | null;
};

// The order a collection lists its assets in, by capture date.
export type SortOrder = "newest-first" | "oldest-first";

export type AlbumAssetType = "audio" | "image" | "other" | "video";

export type AlbumAsset = {
  capturedAt: string | null;
  // Video length in milliseconds; null for stills or when unknown.
  durationMs: number | null;
  id: string;
  livePhotoVideoId: string | null;
  location: string | null;
  name: string;
  type: AlbumAssetType;
};

export type AlbumAssetPageToken =
  | {
      cursor: string;
      kind: "cursor";
    }
  | {
      bucketIndex: number;
      kind: "bucket";
    }
  | {
      kind: "page";
      page: number;
    }
  | {
      // Recently Added: an upload month by its Immich timeBucket value, with
      // the months still to come from the list fetched on the first page.
      kind: "time-bucket";
      later: string[];
      timeBucket: string;
    };

export type AlbumAssetPage = {
  assets: AlbumAsset[];
  nextPageToken: AlbumAssetPageToken | null;
  total: number | null;
};

export type TimelineBucket = {
  assetCount: number;
  // The bucket's ISO start date, which also identifies it in Immich requests.
  timeBucket: string;
};

export type AlbumDetail = Album & {
  // The album's own order, set in Immich.
  order: SortOrder;
};
