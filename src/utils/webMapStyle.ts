import type { LayerSpecification, StyleSpecification } from "maplibre-gl";

export const baseStyleUrl = "https://tiles.openfreemap.org/styles/positron";
export const mapAttribution = '<a href="https://openfreemap.org/">OpenFreeMap</a> &middot; <a href="https://openmaptiles.org/">&copy; OpenMapTiles</a> &middot; <a href="https://www.openstreetmap.org/copyright">&copy; OpenStreetMap</a>';

function styleLayer(layer: LayerSpecification): LayerSpecification {
  const id = layer.id;
  if (layer.type === "background") {
    return { ...layer, paint: { ...layer.paint, "background-color": "#F4F6F5" } };
  }
  if (layer.type === "fill") {
    const fill = id === "park" ? "#CBEEDB"
      : id === "landcover_wood" ? "#C2E8D3"
      : id === "water" ? "#C9E4EF"
      : id === "landuse_residential" ? "#F0F2F3"
      : id === "building" ? "#E6EAE9"
      : null;
    return fill ? { ...layer, paint: { ...layer.paint, "fill-color": fill } } : layer;
  }
  if (layer.type === "line") {
    const line = id === "waterway" ? "#B5D7E8"
      : /motorway|highway_major/.test(id) ? (id.includes("casing") ? "#A1AFC5" : "#CBD5E3")
      : /highway_minor|highway_path/.test(id) ? "#D8E1E8"
      : null;
    return line ? { ...layer, paint: { ...layer.paint, "line-color": line } } : layer;
  }
  if (layer.type === "symbol" && /^highway-name-(minor|path)$/.test(id)) {
    return { ...layer, minzoom: Math.max(layer.minzoom ?? 0, 16) };
  }
  return layer;
}

export function createFriendsMapStyle(style: StyleSpecification): StyleSpecification {
  return { ...style, layers: style.layers.map(styleLayer) };
}
