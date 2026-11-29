import { describe, expect, it } from "vitest";
import { CHINA_BLUEPRINT_ARCS, CHINA_BLUEPRINT_MAP, CHINA_BLUEPRINT_SITES } from "./china-blueprint";

describe("china-blueprint data integrity", () => {
  it("contains all 4 land strategic regions and 4 marine blueprint nodes with valid WGS84 coordinates", () => {
    const land = CHINA_BLUEPRINT_SITES.filter((site) => site.domain === "land");
    const marine = CHINA_BLUEPRINT_SITES.filter((site) => site.domain === "marine");
    expect(land).toHaveLength(4);
    expect(marine).toHaveLength(4);
    for (const site of CHINA_BLUEPRINT_SITES) {
      const [lon, lat] = site.coords;
      expect(lon).toBeGreaterThan(70);
      expect(lon).toBeLessThan(135);
      expect(lat).toBeGreaterThan(15);
      expect(lat).toBeLessThan(55);
      expect(CHINA_BLUEPRINT_MAP[site.id]).toBe(site);
    }
  });

  it("keeps ocean purification explicitly scoped as Term 2 theory / Term 3 first installation", () => {
    const purification = CHINA_BLUEPRINT_MAP.marine_purification;
    expect(purification.stage).toBe("theory_term3");
    expect(purification.actionCost).toBe(0);
    expect(purification.term3Note).toContain("第三任期");
  });

  it("defines the East-West macro divide, regional boundaries, directional arrows, and marine link arcs", () => {
    expect(CHINA_BLUEPRINT_ARCS.some((arc) => arc.kind === "macro_divide")).toBe(true);
    expect(CHINA_BLUEPRINT_ARCS.filter((arc) => arc.kind === "arrow").length).toBeGreaterThanOrEqual(4);
    expect(CHINA_BLUEPRINT_ARCS.some((arc) => arc.kind === "marine_link")).toBe(true);
  });
});
