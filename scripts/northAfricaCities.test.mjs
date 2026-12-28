import test from "node:test";
import assert from "node:assert/strict";
import { northAfricaCities, northAfricaCountries } from "../data/northAfricaCities.ts";

test("catalogue contains exactly 140 city points across seven countries", () => {
  assert.equal(northAfricaCities.length, 140);
  assert.deepEqual([...new Set(northAfricaCities.map(city => city.country))].sort(), [...northAfricaCountries].sort());
});

test("each supported country has exactly 20 city points", () => {
  for (const country of northAfricaCountries) {
    assert.equal(northAfricaCities.filter(city => city.country === country).length, 20, country);
  }
});

test("city names are unique within each country", () => {
  for (const country of northAfricaCountries) {
    const names = northAfricaCities.filter(city => city.country === country).map(city => city.name);
    assert.equal(new Set(names).size, names.length, country);
  }
});

test("every city has valid coordinates and an IANA timezone", () => {
  for (const city of northAfricaCities) {
    assert.ok(city.name.trim(), "city name");
    assert.ok(Number.isFinite(city.latitude) && city.latitude >= -90 && city.latitude <= 90, city.name + " latitude");
    assert.ok(Number.isFinite(city.longitude) && city.longitude >= -180 && city.longitude <= 180, city.name + " longitude");
    assert.doesNotThrow(() => new Intl.DateTimeFormat("en", { timeZone: city.timezone }), city.name + " timezone");
  }
});

test("all catalogued points fit the North Africa map extent", () => {
  for (const city of northAfricaCities) {
    assert.ok(city.longitude >= -18.5 && city.longitude <= 37.5, city.name + " longitude outside map");
    assert.ok(city.latitude >= 3.5 && city.latitude <= 38.5, city.name + " latitude outside map");
  }
});
