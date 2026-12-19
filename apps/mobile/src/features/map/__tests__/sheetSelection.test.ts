import {
  findSelectedPlaceIndex,
  getAllSheetDetentHeights,
  nextSheetDetent,
  resolveSelectionAfterPlacesUpdate,
  snapDetentFromDrag,
} from "../sheetSelection";

describe("ExploreGlassSheet selection & detent math (T3.4)", () => {
  it("computes strictly ordered detent heights clamped within screen bounds", () => {
    const heights = getAllSheetDetentHeights(844, 86);
    expect(heights.collapsed).toBeGreaterThanOrEqual(120);
    expect(heights.half).toBeGreaterThan(heights.collapsed);
    expect(heights.expanded).toBeGreaterThan(heights.half);
    expect(heights.expanded).toBeLessThanOrEqual(844 - 86 - 110);
  });

  it("snaps drag and fling gestures to the projected detent", () => {
    const heights = { collapsed: 148, half: 350, expanded: 620 };

    // Release gently near half -> half
    expect(snapDetentFromDrag(360, 0, heights)).toBe("half");
    // Fast upward fling from collapsed -> expanded or half
    expect(snapDetentFromDrag(240, -1200, heights)).toBe("half");
    expect(snapDetentFromDrag(400, -1600, heights)).toBe("expanded");
    // Fast downward fling from half -> collapsed
    expect(snapDetentFromDrag(340, 1400, heights)).toBe("collapsed");
  });

  it("cycles detents cleanly for accessible tap toggle", () => {
    expect(nextSheetDetent("collapsed")).toBe("half");
    expect(nextSheetDetent("half")).toBe("expanded");
    expect(nextSheetDetent("expanded")).toBe("collapsed");
  });

  it("preserves selection while place remains visible and clears when removed", () => {
    const places = [{ id: "p1" }, { id: "p2" }, { id: "p3" }];
    expect(resolveSelectionAfterPlacesUpdate("p2", places)).toBe("p2");
    expect(findSelectedPlaceIndex("p2", places)).toBe(1);

    // Filtered out -> clear highlight
    const filtered = [{ id: "p1" }, { id: "p3" }];
    expect(resolveSelectionAfterPlacesUpdate("p2", filtered)).toBeNull();
    expect(findSelectedPlaceIndex("p2", filtered)).toBe(-1);
    expect(resolveSelectionAfterPlacesUpdate(null, places)).toBeNull();
  });
});
