import type { WaterBody } from "./water-bodies";
import { riverReaches } from "./river-reaches";

// These colours were measured from the supplied heatmap reference. They are
// reserved for the scientific layer, not the site's brand or status colours.
export const densityColours = ["#03042a", "#0416ea", "#0fbdf0", "#7ced91", "#e9c11e", "#F0764F", "#a10f08"] as const;
export type DensityPoint = { lng: number; lat: number; weight: number; source: "synthetic_example" };
export type DensityScenario = {
  bodyId: WaterBody["id"];
  source: "synthetic_example";
  center: { lng: number; lat: number };
  bounds: [number, number, number, number];
  polygons: (typeof riverReaches)[WaterBody["id"]]["polygons"];
  points: DensityPoint[];
};

/** A fixed, labelled demonstration, isolated from telemetry and stored reports. */
export function densityScenario(body: WaterBody): DensityScenario {
  const { marker, samples, polygons } = riverReaches[body.id];
  const vertices = polygons.flat(2);
  const lons = vertices.map(([lng]) => lng);
  const lats = vertices.map(([, lat]) => lat);
  const pad = .0001;
  const bounds: DensityScenario["bounds"] = [Math.min(...lons) - pad, Math.min(...lats) - pad,
    Math.max(...lons) + pad, Math.max(...lats) + pad];
  const longitudeScale = Math.cos(marker.lat * Math.PI / 180);
  const points = samples.map(([lng, lat]) => {
    const distance = Math.hypot((lng - marker.lng) * longitudeScale, lat - marker.lat);
    return { lng, lat, weight: .12 + .86 * Math.exp(-.5 * (distance / .0018) ** 2), source: "synthetic_example" as const };
  });
  return { bodyId: body.id, source: "synthetic_example", center: marker, bounds, polygons, points };
}

export function densityGeoJSON(scenario: DensityScenario) {
  return { type: "FeatureCollection" as const, features: scenario.points.map(point => ({
    type: "Feature" as const, properties: { weight: point.weight, source: point.source, waterBody: scenario.bodyId },
    geometry: { type: "Point" as const, coordinates: [point.lng, point.lat] },
  })) };
}

/** Project the gradient and river boundaries in the same space as the map tiles. */
export function densityProjection(bounds: DensityScenario["bounds"], width: number, height: number) {
  const [west, south, east, north] = bounds;
  const origin = mapPixel(west, north, 0);
  const end = mapPixel(east, south, 0);
  return (lng: number, lat: number) => {
    const p = mapPixel(lng, lat, 0);
    return { x: (p.x - origin.x) / (end.x - origin.x) * width, y: (p.y - origin.y) / (end.y - origin.y) * height };
  };
}

/** A relative demo index for rasterisation within the river outline. */
export function densityField(scenario: DensityScenario, width: number, height: number, radius = 13) {
  const field = new Float32Array(width * height);
  const project = densityProjection(scenario.bounds, width, height);
  const sigma = Math.max(2, radius), reach = Math.ceil(sigma * 3), denominator = 2 * sigma * sigma;
  for (const point of scenario.points) {
    const { x: px, y: py } = project(point.lng, point.lat);
    for (let y = Math.max(0, Math.floor(py - reach)); y < Math.min(height, Math.ceil(py + reach)); y++) {
      for (let x = Math.max(0, Math.floor(px - reach)); x < Math.min(width, Math.ceil(px + reach)); x++) {
        field[y * width + x] += point.weight * Math.exp(-((x - px) ** 2 + (y - py) ** 2) / denominator);
      }
    }
  }
  let maximum = 0;
  for (const value of field) if (value > maximum) maximum = value;
  if (maximum) for (let i = 0; i < field.length; i++) field[i] /= maximum;
  return field;
}

export function densityRGB(value: number): [number, number, number] {
  const position = Math.max(0, Math.min(1, Number.isFinite(value) ? value : 0)) * (densityColours.length - 1);
  const index = Math.min(densityColours.length - 2, Math.floor(position)), fraction = position - index;
  const colour = (hex: string) => [1, 3, 5].map(offset => parseInt(hex.slice(offset, offset + 2), 16));
  const a = colour(densityColours[index]), b = colour(densityColours[index + 1]);
  return a.map((v, i) => Math.round(v + (b[i] - v) * fraction)) as [number, number, number];
}

/** Web Mercator pixels: shared by the 2D basemap, heat layer and team marker. */
export function mapPixel(lng: number, lat: number, zoom: number) {
  const size = 256 * 2 ** zoom, latitude = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const sine = Math.sin(latitude * Math.PI / 180);
  return { x: (lng + 180) / 360 * size, y: (.5 - Math.log((1 + sine) / (1 - sine)) / (4 * Math.PI)) * size };
}
export function mapCoordinate(x: number, y: number, zoom: number) {
  const size = 256 * 2 ** zoom;
  return { lng: ((x / size * 360) % 360 + 360) % 360 - 180,
    lat: Math.atan(Math.sinh(Math.PI * (1 - 2 * Math.max(0, Math.min(size, y)) / size))) * 180 / Math.PI };
}
