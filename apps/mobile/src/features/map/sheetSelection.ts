import type { Place } from "@been-there/api-client";

export type SheetDetent = "collapsed" | "half" | "expanded";

export const SHEET_DETENT_ORDER: readonly SheetDetent[] = [
  "collapsed",
  "half",
  "expanded",
];

/**
 * Computes responsive heights for the three-detent Explore Glass sheet,
 * ensuring the sheet never overflows the screen or crowds the top status bar.
 */
export function getSheetDetentHeight(
  detent: SheetDetent,
  screenHeight: number,
  tabBarOffset: number
): number {
  const safeHeight = Number.isFinite(screenHeight) && screenHeight > 0 ? screenHeight : 812;
  const maxAvailable = Math.max(240, safeHeight - tabBarOffset - 110);

  const rawHeights: Record<SheetDetent, number> = {
    collapsed: 148,
    half: Math.round(safeHeight * 0.42),
    expanded: Math.round(safeHeight * 0.74),
  };

  return Math.max(120, Math.min(rawHeights[detent], maxAvailable));
}

export function getAllSheetDetentHeights(
  screenHeight: number,
  tabBarOffset: number
): Record<SheetDetent, number> {
  return {
    collapsed: getSheetDetentHeight("collapsed", screenHeight, tabBarOffset),
    half: getSheetDetentHeight("half", screenHeight, tabBarOffset),
    expanded: getSheetDetentHeight("expanded", screenHeight, tabBarOffset),
  };
}

/**
 * Keeps the selected place active while it remains in the visible result set;
 * clears both pin and card highlights when filtering or panning removes it.
 */
export function resolveSelectionAfterPlacesUpdate(
  selectedPlaceId: string | null,
  places: readonly Pick<Place, "id">[]
): string | null {
  if (!selectedPlaceId) {
    return null;
  }
  return places.some((place) => place.id === selectedPlaceId)
    ? selectedPlaceId
    : null;
}

export function findSelectedPlaceIndex(
  selectedPlaceId: string | null,
  places: readonly Pick<Place, "id">[]
): number {
  if (!selectedPlaceId) {
    return -1;
  }
  return places.findIndex((place) => place.id === selectedPlaceId);
}

/**
 * Picks the target detent after a drag/fling release using velocity projection.
 */
export function snapDetentFromDrag(
  currentHeight: number,
  velocityY: number,
  heights: Record<SheetDetent, number>
): SheetDetent {
  "worklet";
  // Dragging upward produces negative velocityY in screen coordinates.
  const projected = currentHeight - velocityY * 0.16;

  const detents: readonly SheetDetent[] = ["collapsed", "half", "expanded"];
  let best: SheetDetent = "half";
  let smallestDistance = Number.POSITIVE_INFINITY;

  for (const detent of detents) {
    const distance = Math.abs(projected - heights[detent]);
    if (distance < smallestDistance) {
      smallestDistance = distance;
      best = detent;
    }
  }

  return best;
}

export function nextSheetDetent(current: SheetDetent): SheetDetent {
  if (current === "collapsed") {
    return "half";
  }
  if (current === "half") {
    return "expanded";
  }
  return "collapsed";
}
