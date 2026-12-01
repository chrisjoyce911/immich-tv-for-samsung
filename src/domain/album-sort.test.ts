import { describe, expect, it } from "vitest";
import { testAlbum } from "../test/album";
import type { Album } from "./album";
import {
  findAlbumGroupJump,
  normalizeAlbumSortOrder,
  readAlbumSortGroup,
  sortAlbums,
  type AlbumSortOrder
} from "./album-sort";

const ids = (albums: Album[]) => albums.map((album) => album.id);

const library = [
  testAlbum({
    assetCount: 12,
    endDate: "2024-06-30",
    id: "summer",
    name: "Summer",
    startDate: "2024-03-01",
    updatedAt: "2026-01-10T00:00:00.000Z"
  }),
  testAlbum({
    assetCount: 300,
    assetsUpdatedAt: "2026-11-29T09:43:48.013Z",
    endDate: "2026-11-01",
    id: "dogs",
    name: "all dogs",
    startDate: "2004-02-10",
    updatedAt: "2025-01-01T00:00:00.000Z"
  }),
  testAlbum({
    assetCount: 40,
    endDate: "2019-12-31",
    id: "album-10",
    name: "Album 10",
    startDate: "2019-01-01"
  }),
  testAlbum({ assetCount: 40, id: "album-2", name: "Album 2" }),
  testAlbum({ assetCount: 1, id: "untitled", name: "  " })
];

describe("album sorting", () => {
  it("puts recently updated albums first, by asset changes or the album itself", () => {
    expect(ids(sortAlbums(library, "recently-updated"))).toEqual([
      "dogs",
      "summer",
      // No times: by name, untitled last.
      "album-2",
      "album-10",
      "untitled"
    ]);
  });

  it("sorts by the newest or oldest photo, with undated albums last", () => {
    expect(ids(sortAlbums(library, "newest"))).toEqual([
      "dogs",
      "summer",
      "album-10",
      "album-2",
      "untitled"
    ]);
    expect(ids(sortAlbums(library, "oldest"))).toEqual([
      "dogs",
      "album-10",
      "summer",
      "album-2",
      "untitled"
    ]);
  });

  it("sorts names naturally, ignoring case, with untitled albums last", () => {
    expect(ids(sortAlbums(library, "name"))).toEqual([
      "album-2",
      "album-10",
      "dogs",
      "summer",
      "untitled"
    ]);
  });

  it("puts the biggest albums first, breaking ties by name", () => {
    expect(ids(sortAlbums(library, "most-photos"))).toEqual([
      "dogs",
      "album-2",
      "album-10",
      "summer",
      "untitled"
    ]);
  });

  it("leaves the albums it was given unchanged", () => {
    const before = ids(library);

    sortAlbums(library, "name");
    expect(ids(library)).toEqual(before);
  });

  it("reads an unknown stored order as Newest photos", () => {
    expect(normalizeAlbumSortOrder("name")).toBe("name");
    expect(normalizeAlbumSortOrder("recently-updated")).toBe("recently-updated");
    expect(normalizeAlbumSortOrder("sideways")).toBe("newest");
    expect(normalizeAlbumSortOrder(undefined)).toBe("newest");
  });
});

describe("album sort groups and channel jumps", () => {
  const group = (album: Album, order: AlbumSortOrder) => readAlbumSortGroup(album, order);

  it("groups by year for date orders and by first letter for names", () => {
    expect(group(library[0]!, "newest")).toBe("2024");
    expect(group(library[0]!, "oldest")).toBe("2024");
    expect(group(library[1]!, "oldest")).toBe("2004");
    expect(group(library[1]!, "name")).toBe("A");
    expect(group(testAlbum({ id: "x", name: "2024 trip" }), "name")).toBe("#");
    expect(group(library[4]!, "name")).toBeNull();
    expect(group(library[0]!, "most-photos")).toBeNull();
  });

  it("moves down to the next group and up to a group's start", () => {
    const albums = sortAlbums(library, "newest");
    // dogs 2026, summer 2024, album-10 2019, then undated albums.

    expect(findAlbumGroupJump(albums, "newest", 0, 1)).toBe(1);
    expect(findAlbumGroupJump(albums, "newest", 1, 1)).toBe(2);
    // Undated albums are not a group to jump to.
    expect(findAlbumGroupJump(albums, "newest", 2, 1)).toBe(2);
    expect(findAlbumGroupJump(albums, "newest", 2, -1)).toBe(1);
    expect(findAlbumGroupJump(albums, "newest", 0, -1)).toBe(0);
  });

  it("goes to the start of the current group before the previous one", () => {
    const albums = ["Apple", "Avocado", "Banana", "Blueberry"].map((name) =>
      testAlbum({ id: name, name })
    );

    expect(findAlbumGroupJump(albums, "name", 3, -1)).toBe(2);
    expect(findAlbumGroupJump(albums, "name", 2, -1)).toBe(0);
    expect(findAlbumGroupJump(albums, "most-photos", 1, 1)).toBe(1);
  });
});
