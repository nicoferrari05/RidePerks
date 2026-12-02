import { test } from "node:test";
import assert from "node:assert/strict";
import {
  businessPlaces,
  directionsLink,
  mapPoints,
  placeName,
  readBranches,
} from "../lib/platform/map-area.ts";

test("the branches column is read defensively", () => {
  assert.deepEqual(readBranches(null), []);
  assert.deepEqual(readBranches("[]"), []);
  assert.deepEqual(
    readBranches([
      { label: " Vía España ", address: " Calle 50 ", latitude: 9.0, longitude: -79.5 },
      { address: "Albrook", latitude: 9.0 },
      { label: "", address: "   " },
      "texto",
      null,
    ]),
    [
      { label: "Vía España", address: "Calle 50", latitude: 9.0, longitude: -79.5 },
      // Half a point is dropped, the address stays.
      { label: null, address: "Albrook", latitude: null, longitude: null },
    ],
  );
});

test("each business gives its main address first, then its branches", () => {
  const b = {
    id: "b1",
    name: "Taller Uno",
    category: "mantenimiento",
    address: "Calle 50",
    latitude: 9.0,
    longitude: -79.5,
    branches: [
      { label: "Albrook", address: "Albrook Mall", latitude: 8.97, longitude: -79.55 },
      { label: null, address: "Costa del Este", latitude: null, longitude: null },
    ],
  };
  const places = businessPlaces(b);
  assert.deepEqual(
    places.map((p) => [p.key, p.main, placeName(p)]),
    [
      ["b1:0", true, "Principal"],
      ["b1:1", false, "Albrook"],
      ["b1:2", false, "Sucursal"],
    ],
  );
  // Only places with a point become pins; each keeps its business id.
  assert.deepEqual(
    mapPoints([b, { ...b, id: "b2", latitude: null, longitude: null, branches: [] }]).map(
      (p) => [p.key, p.id],
    ),
    [
      ["b1:0", "b1"],
      ["b1:1", "b1"],
    ],
  );
  assert.match(directionsLink({ name: b.name, ...places[1] }), /query=8\.970000,-79\.550000$/);
  assert.match(directionsLink({ name: b.name, ...places[2] }), /Costa%20del%20Este/);
});
