import type { StyleSpecification } from "maplibre-gl";
import { createFriendsMapStyle } from "../src/utils/webMapStyle";

const style: StyleSpecification = {
  version: 8,
  sources: { map: { type: "vector", url: "https://example.test/tiles" } },
  layers: [
    { id: "background", type: "background", paint: { "background-color": "#ffffff" } },
    { id: "park", type: "fill", source: "map", "source-layer": "park", paint: { "fill-color": "#dddddd", "fill-opacity": 0.6 } },
    { id: "highway-name-minor", type: "symbol", source: "map", "source-layer": "transportation_name", minzoom: 12 },
    { id: "label_city", type: "symbol", source: "map", "source-layer": "place", minzoom: 6 },
  ],
};

test("lightens the map while keeping park opacity, city labels, and sources", () => {
  const adjusted = createFriendsMapStyle(style);
  expect(adjusted.layers[0]).toMatchObject({ paint: { "background-color": "#F4F6F5" } });
  expect(adjusted.layers[1]).toMatchObject({ paint: { "fill-color": "#CBEEDB", "fill-opacity": 0.6 } });
  expect(adjusted.layers[2]).toMatchObject({ minzoom: 16 });
  expect(adjusted.layers[3]).toBe(style.layers[3]);
  expect(adjusted.sources).toBe(style.sources);
  expect(style.layers[1]).toMatchObject({ paint: { "fill-color": "#dddddd" } });
});
