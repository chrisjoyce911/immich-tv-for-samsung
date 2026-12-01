import type { Album } from "./album";

// How the Albums screen orders albums. The choice is remembered on the TV.
export type AlbumSortOrder = "most-photos" | "name" | "newest" | "oldest" | "recently-updated";

// Recently updated comes last: it relies on Immich's
// lastModifiedAssetTimestamp, which Immich marks as used only by its mobile
// app and may remove (the album's own updatedAt stands in without it).
export const albumSortOrders: AlbumSortOrder[] = [
  "newest",
  "oldest",
  "name",
  "most-photos",
  "recently-updated"
];

export const defaultAlbumSortOrder: AlbumSortOrder = "newest";

export function normalizeAlbumSortOrder(value: unknown): AlbumSortOrder {
  return albumSortOrders.find((order) => order === value) ?? defaultAlbumSortOrder;
}

// A sorted copy. Albums without the value being sorted on (no dates, no
// name) go last; ties are broken by name, then id, so the order is stable.
export function sortAlbums(albums: Album[], order: AlbumSortOrder): Album[] {
  return albums
    .slice()
    .sort((a, b) => compareAlbums(a, b, order) || compareNames(a, b) || compareText(a.id, b.id));
}

function compareAlbums(a: Album, b: Album, order: AlbumSortOrder): number {
  switch (order) {
    case "recently-updated":
      return compareMissingLast(readActivityTime(a), readActivityTime(b), (x, y) => y - x);
    case "newest":
      return compareMissingLast(a.endDate, b.endDate, (x, y) => compareText(y, x));
    case "oldest":
      return compareMissingLast(a.startDate, b.startDate, compareText);
    case "name":
      return compareNames(a, b);
    case "most-photos":
      return b.assetCount - a.assetCount;
  }
}

// What a CH ▲/▼ press jumps between: the year when sorted by a date, the
// first letter when sorted by name ("#" for a digit or symbol), or null when
// the order has no groups (Most photos) or the album has no value.
export function readAlbumSortGroup(album: Album, order: AlbumSortOrder): string | null {
  switch (order) {
    case "recently-updated": {
      const time = readActivityTime(album);
      return time === null ? null : String(new Date(time).getFullYear());
    }
    case "newest":
      return album.endDate ? album.endDate.slice(0, 4) : null;
    case "oldest":
      return album.startDate ? album.startDate.slice(0, 4) : null;
    case "name": {
      const first = album.name.trim().charAt(0).toUpperCase();
      return first ? (first.toLowerCase() !== first ? first : "#") : null;
    }
    case "most-photos":
      return null;
  }
}

// The index CH ▲ (-1) or CH ▼ (1) moves to from `index` in sorted albums:
// down to the first album of the next group; up to the start of the current
// group, or of the previous one when already at a start. Unchanged when
// there is nowhere to go.
export function findAlbumGroupJump(
  albums: Album[],
  order: AlbumSortOrder,
  index: number,
  direction: -1 | 1
): number {
  const groupAt = (i: number) => readAlbumSortGroup(albums[i]!, order);

  if (!albums[index] || groupAt(index) === null) {
    return index;
  }

  if (direction === 1) {
    for (let i = index + 1; i < albums.length; i += 1) {
      const group = groupAt(i);

      if (group === null) {
        return index;
      }

      if (group !== groupAt(index)) {
        return i;
      }
    }

    return index;
  }

  const start = (i: number) => {
    let s = i;
    while (s > 0 && groupAt(s - 1) === groupAt(i)) s -= 1;
    return s;
  };
  const currentStart = start(index);

  return currentStart < index ? currentStart : currentStart > 0 ? start(currentStart - 1) : index;
}

// When the album last changed: its newest asset change, or the album itself
// when Immich doesn't say (it marks the former as used only by its mobile app).
function readActivityTime(album: Album): number | null {
  const value = album.assetsUpdatedAt ?? album.updatedAt;
  const time = value ? new Date(value).getTime() : NaN;

  return Number.isNaN(time) ? null : time;
}

function compareMissingLast<T>(a: T | null, b: T | null, compare: (a: T, b: T) => number): number {
  if (a === null || b === null) {
    return a === null ? (b === null ? 0 : 1) : -1;
  }

  return compare(a, b);
}

// Names in a natural order, ignoring case and accents ("Album 2" before
// "Album 10"); untitled albums last.
function compareNames(a: Album, b: Album): number {
  const nameA = a.name.trim();
  const nameB = b.name.trim();

  return compareMissingLast(nameA || null, nameB || null, (x, y) =>
    x.localeCompare(y, undefined, { numeric: true, sensitivity: "base" })
  );
}

function compareText(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}
