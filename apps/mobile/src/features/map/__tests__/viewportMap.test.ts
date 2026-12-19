import {
  DEFAULT_CITY_PRESET,
  getCityPresetByName,
} from "../cityPresets";
import {
  DEFAULT_TILE_ATTRIBUTION,
  resolveMapTileConfig,
} from "../tileConfig";
import {
  boundsToQueryParams,
  cameraToViewportBounds,
  placeToLngLat,
} from "../viewportBounds";
import { createViewportSearchController } from "../viewportSearchController";

describe("ExpoKit Map Explore utilities (T3.3)", () => {
  it("converts place coordinates strictly to [lng, lat] order", () => {
    const coord = placeToLngLat({ longitude: -66.9036, latitude: 10.4806 });
    expect(coord).toEqual([-66.9036, 10.4806]);
    expect(coord[0]).toBe(-66.9036);
    expect(coord[1]).toBe(10.4806);
  });

  it("computes clamped geographic bounds and query params from settled camera", () => {
    const bounds = cameraToViewportBounds(
      { center: DEFAULT_CITY_PRESET.center, zoom: 12.5 },
      { width: 390, height: 844 }
    );
    expect(bounds.minLat).toBeLessThan(10.4806);
    expect(bounds.maxLat).toBeGreaterThan(10.4806);
    expect(bounds.minLng).toBeLessThan(-66.9036);
    expect(bounds.maxLng).toBeGreaterThan(-66.9036);

    const query = boundsToQueryParams(bounds);
    expect(Number(query.min_lat)).toBeCloseTo(bounds.minLat, 5);
    expect(Number(query.max_lng)).toBeCloseTo(bounds.maxLng, 5);

    const extreme = cameraToViewportBounds(
      { center: [179.9, 84.9], zoom: 1 },
      { width: 1200, height: 1200 }
    );
    expect(extreme.minLng).toBeGreaterThanOrEqual(-180);
    expect(extreme.maxLng).toBeLessThanOrEqual(180);
    expect(extreme.minLat).toBeGreaterThanOrEqual(-85.0512);
    expect(extreme.maxLat).toBeLessThanOrEqual(85.0512);
  });

  it("falls back to Caracas when GPS city is missing or unknown", () => {
    expect(getCityPresetByName(null).id).toBe("caracas");
    expect(getCityPresetByName("Unknown City").id).toBe("caracas");
    expect(getCityPresetByName("Madrid").id).toBe("madrid");
    expect(getCityPresetByName("bogota").name).toBe("Bogotá");
  });

  it("ignores stale out-of-order responses during rapid camera pans", async () => {
    let resolveFirst!: (items: string[]) => void;
    let resolveSecond!: (items: string[]) => void;

    const fetcher = jest
      .fn()
      .mockImplementationOnce(
        () =>
          new Promise<string[]>((resolve) => {
            resolveFirst = resolve;
          })
      )
      .mockImplementationOnce(
        () =>
          new Promise<string[]>((resolve) => {
            resolveSecond = resolve;
          })
      );

    const controller = createViewportSearchController<string>(fetcher);
    const dummyBounds = cameraToViewportBounds(
      { center: DEFAULT_CITY_PRESET.center, zoom: 12 },
      { width: 390, height: 844 }
    );

    const p1 = controller.run(dummyBounds);
    const p2 = controller.run(dummyBounds);

    resolveSecond(["new-spot"]);
    const r2 = await p2;
    expect(r2).toEqual({ applied: true, items: ["new-spot"] });

    resolveFirst(["stale-spot"]);
    const r1 = await p1;
    expect(r1).toEqual({ applied: false });
  });

  it("returns empty results and errors cleanly for the latest request", async () => {
    const emptyController = createViewportSearchController<string>(
      async () => []
    );
    const bounds = cameraToViewportBounds(
      { center: DEFAULT_CITY_PRESET.center, zoom: 12 },
      { width: 390, height: 844 }
    );
    expect(await emptyController.run(bounds)).toEqual({
      applied: true,
      items: [],
    });

    const failingController = createViewportSearchController<string>(
      async () => {
        throw new Error("tiles down");
      }
    );
    expect(await failingController.run(bounds)).toEqual({
      applied: true,
      error: "tiles down",
    });
  });

  it("always preserves non-empty tile attribution and supports production tile overrides", () => {
    const dev = resolveMapTileConfig({});
    expect(dev.isProductionProvider).toBe(false);
    expect(dev.tileUrl).toBeUndefined();
    expect(dev.attribution).toBe(DEFAULT_TILE_ATTRIBUTION);

    const prod = resolveMapTileConfig({
      tileUrl: "https://tiles.example.com/{z}/{x}/{y}.png",
      attribution: "© MapTiler © OpenStreetMap",
    });
    expect(prod.isProductionProvider).toBe(true);
    expect(prod.tileUrl).toBe("https://tiles.example.com/{z}/{x}/{y}.png");
    expect(prod.attribution).toBe("© MapTiler © OpenStreetMap");

    const prodDefaultAttr = resolveMapTileConfig({
      tileUrl: "https://tiles.example.com/{z}/{x}/{y}.png",
      attribution: "   ",
    });
    expect(prodDefaultAttr.attribution.length).toBeGreaterThan(0);
  });
});
