type Position = [number, number];

type GeoJsonGeometry =
  | { type: "Polygon"; coordinates: Position[][] }
  | { type: "MultiPolygon"; coordinates: Position[][][] };

type GeoJsonFeature = { type: "Feature"; geometry: GeoJsonGeometry | null };
type GeoJsonCollection = { type: "FeatureCollection"; features: GeoJsonFeature[] };

const EPSILON = 1e-9;

function isPosition(value: unknown): value is Position {
  return Array.isArray(value) && value.length >= 2 &&
    typeof value[0] === "number" && Number.isFinite(value[0]) &&
    typeof value[1] === "number" && Number.isFinite(value[1]);
}

function pointOnSegment(point: Position, start: Position, end: Position): boolean {
  const [x, y] = point;
  const [x1, y1] = start;
  const [x2, y2] = end;
  const cross = (x - x1) * (y2 - y1) - (y - y1) * (x2 - x1);
  if (Math.abs(cross) > EPSILON) return false;
  const dot = (x - x1) * (x2 - x1) + (y - y1) * (y2 - y1);
  if (dot < -EPSILON) return false;
  const lengthSquared = (x2 - x1) ** 2 + (y2 - y1) ** 2;
  return dot <= lengthSquared + EPSILON;
}

function pointInRing(point: Position, ring: unknown): boolean {
  if (!Array.isArray(ring) || ring.length < 4 || !ring.every(isPosition)) return false;
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j] as Position;
    const b = ring[i] as Position;
    if (pointOnSegment(point, a, b)) return true;
    const crosses = (a[1] > point[1]) !== (b[1] > point[1]) &&
      point[0] < ((b[0] - a[0]) * (point[1] - a[1])) / (b[1] - a[1]) + a[0];
    if (crosses) inside = !inside;
  }
  return inside;
}

function pointInPolygon(point: Position, rings: unknown): boolean {
  if (!Array.isArray(rings) || !rings.length || !pointInRing(point, rings[0])) return false;
  // GeoJSON interior rings are holes. A point on a hole boundary is outside.
  for (const hole of rings.slice(1)) {
    if (pointInRing(point, hole)) return false;
  }
  return true;
}

/**
 * Returns null when the supplied boundary payload is absent or malformed.
 * Polygon and MultiPolygon boundaries are evaluated in GeoJSON [longitude, latitude] order.
 */
export function isPointInGeoJsonBoundary(
  geoJson: unknown,
  longitude: number,
  latitude: number,
): boolean | null {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude) ||
      longitude < -180 || longitude > 180 || latitude < -90 || latitude > 90) return false;
  if (!geoJson || typeof geoJson !== "object") return null;

  const root = geoJson as Record<string, unknown>;
  const rawFeatures = root.type === "FeatureCollection"
    ? root.features
    : root.type === "Feature" ? [root] : null;
  if (!Array.isArray(rawFeatures)) return null;

  const point: Position = [longitude, latitude];
  let usableGeometry = false;
  for (const rawFeature of rawFeatures) {
    if (!rawFeature || typeof rawFeature !== "object") continue;
    const feature = rawFeature as Record<string, unknown>;
    if (feature.type !== "Feature" || !feature.geometry || typeof feature.geometry !== "object") continue;
    const geometry = feature.geometry as Record<string, unknown>;
    if (geometry.type === "Polygon" && Array.isArray(geometry.coordinates)) {
      usableGeometry = true;
      if (pointInPolygon(point, geometry.coordinates)) return true;
    } else if (geometry.type === "MultiPolygon" && Array.isArray(geometry.coordinates)) {
      usableGeometry = true;
      if (geometry.coordinates.some(polygon => pointInPolygon(point, polygon))) return true;
    }
  }
  return usableGeometry ? false : null;
}

/** Approximate fallback used only until the official regional boundary payload is available. */
export function isWithinApproximateMoroccoCoverage(longitude: number, latitude: number): boolean {
  if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) return false;
  const polygon: Position[] = [
    [-17.2, 21.0], [-17.2, 23.3], [-17.2, 24.2], [-16.5, 26.0],
    [-13.4, 27.2], [-12.0, 28.0], [-11.0, 29.0], [-10.2, 29.5],
    [-10.0, 30.5], [-10.0, 31.5], [-9.5, 32.3], [-8.7, 33.25],
    [-7.8, 33.6], [-7.0, 34.05], [-6.2, 35.5], [-5.95, 35.8],
    [-5.3, 36.0], [-4.8, 35.2], [-4.0, 35.35], [-3.0, 35.4],
    [-2.0, 35.3], [-1.0, 34.8], [-1.0, 32.0], [-2.4, 30.0],
    [-3.8, 28.0], [-5.5, 26.0], [-8.0, 24.0], [-10.5, 22.0],
    [-13.0, 21.0], [-17.2, 21.0],
  ];
  return pointInRing([longitude, latitude], [...polygon, polygon[0]]);
}
