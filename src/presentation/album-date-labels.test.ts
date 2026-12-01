import { describe, expect, it } from "vitest";
import { formatAlbumDateRange } from "./date-labels";

describe("album date range labels", () => {
  const range = (startDate: string | null, endDate: string | null) =>
    formatAlbumDateRange({ endDate, startDate });

  it("names one month, months within a year, or the years", () => {
    expect(range("2024-03-01", "2024-03-30")).toBe("Mar 2024");
    expect(range("2024-03-01", "2024-06-30")).toBe("Mar–Jun 2024");
    expect(range("2022-11-05", "2024-02-01")).toBe("2022–2024");
  });

  it("reads Immich's local dates without the time zone moving a month", () => {
    expect(range("2024-01-01", "2024-01-01")).toBe("Jan 2024");
    expect(range("2023-12-31", "2023-12-31")).toBe("Dec 2023");
  });

  it("copes with one date, reversed dates, or none", () => {
    expect(range("2024-03-01", null)).toBe("Mar 2024");
    expect(range(null, "2024-06-30")).toBe("Jun 2024");
    expect(range("2024-06-30", "2024-03-01")).toBe("Mar–Jun 2024");
    expect(range(null, null)).toBe("");
    expect(range("2024-13-01", "garbage")).toBe("");
  });
});
