import type { ViewportBounds } from "./viewportBounds";

export interface ViewportSearchResult<T> {
  applied: boolean;
  items?: T[];
  error?: string;
}

export interface ViewportSearchController<T> {
  run: (bounds: ViewportBounds) => Promise<ViewportSearchResult<T>>;
  cancelPending: () => void;
  getLatestSequence: () => number;
}

/**
 * Coordinates rapid viewport pans so out-of-order responses from earlier
 * camera positions can never overwrite newer results.
 */
export function createViewportSearchController<T>(
  fetcher: (bounds: ViewportBounds) => Promise<T[]>
): ViewportSearchController<T> {
  let latestSeq = 0;

  return {
    async run(bounds: ViewportBounds): Promise<ViewportSearchResult<T>> {
      const seq = ++latestSeq;
      try {
        const items = await fetcher(bounds);
        if (seq !== latestSeq) {
          return { applied: false };
        }
        return { applied: true, items };
      } catch (err) {
        if (seq !== latestSeq) {
          return { applied: false };
        }
        return {
          applied: true,
          error: err instanceof Error ? err.message : "Network request failed",
        };
      }
    },
    cancelPending() {
      latestSeq += 1;
    },
    getLatestSequence() {
      return latestSeq;
    },
  };
}
