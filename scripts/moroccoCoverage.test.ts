import test from "node:test";
import assert from "node:assert/strict";
import {
  isPointInGeoJsonBoundary,
  isWithinApproximateMoroccoCoverage,
} from "../helpers/moroccoCoverage.ts";

const square = {
  type: "FeatureCollection",
  features: [{
    type: "Feature",
    properties: {},
    geometry: {
      type: "Polygon",
      coordinates: [
        [[-10, 30], [-5, 30], [-5, 35], [-10, 35], [-10, 30]],
        [[-8, 32], [-7, 32], [-7, 33], [-8, 33], [-8, 32]],
      ],
    },
  }],
};

test("accepts a point inside an administrative polygon", () => {
  assert.equal(isPointInGeoJsonBoundary(square, -9, 31), true);
});

test("rejects a point outside all administrative polygons", () => {
  assert.equal(isPointInGeoJsonBoundary(square, -4, 31), false);
});

test("treats polygon outer boundaries as inside", () => {
  assert.equal(isPointInGeoJsonBoundary(square, -10, 32), true);
});

test("respects GeoJSON interior rings (holes)", () => {
  assert.equal(isPointInGeoJsonBoundary(square, -7.5, 32.5), false);
  assert.equal(isPointInGeoJsonBoundary(square, -8, 32.5), false);
});

test("supports MultiPolygon geometry", () => {
  const multi = {
    type: "Feature",
    geometry: {
      type: "MultiPolygon",
      coordinates: [
        [[[-10, 30], [-9, 30], [-9, 31], [-10, 31], [-10, 30]]],
        [[[-5, 30], [-4, 30], [-4, 31], [-5, 31], [-5, 30]]],
      ],
    },
  };
  assert.equal(isPointInGeoJsonBoundary(multi, -4.5, 30.5), true);
  assert.equal(isPointInGeoJsonBoundary(multi, -7, 30.5), false);
});

test("returns null for unavailable or unusable boundary data", () => {
  assert.equal(isPointInGeoJsonBoundary(null, -8, 33), null);
  assert.equal(isPointInGeoJsonBoundary({ type: "FeatureCollection", features: [] }, -8, 33), null);
});

test("rejects invalid geographic coordinates", () => {
  assert.equal(isPointInGeoJsonBoundary(square, 181, 33), false);
  assert.equal(isPointInGeoJsonBoundary(square, -8, Number.NaN), false);
});

test("approximate fallback includes key Moroccan locations and excludes distant locations", () => {
  assert.equal(isWithinApproximateMoroccoCoverage(-8.5, 33.25), true);
  assert.equal(isWithinApproximateMoroccoCoverage(-7.92, 31.14), true);
  assert.equal(isWithinApproximateMoroccoCoverage(2.35, 48.86), false);
});
