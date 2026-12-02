import { polygonPaths, projectPoint } from "./geometry";

// Source properties never become executable markup or basemap requests.
export function boundaryFeatures(layers, selectedId) {
  const features = [], errors = [];
  layers.forEach((layer) => {
    try {
      polygonPaths(layer.geojson);
      const source = layer.geojson.type === "FeatureCollection" ? layer.geojson.features : [layer.geojson];
      source.forEach((item) => features.push({ type: "Feature",
        geometry: item.type === "Feature" ? item.geometry : item,
        properties: { id: String(layer.id), name: layer.name, color: layer.color,
          label: layer.reference ? `${layer.reference.name}${layer.publication?.relation === "source_area_association" ? "\nsource-area association" : ""}` : layer.name,
          selectable: !!layer.selectable, selected: layer.id === selectedId } }));
    } catch (_) { errors.push(`${layer.name}: the stored geometry cannot be rendered.`); }
  });
  return { data: { type: "FeatureCollection", features }, errors };
}

// A popup anchor is a published boundary vertex, never a fabricated GPS record.
export function boundaryAnchor(layer) {
  const feature = layer?.geojson?.type === "FeatureCollection" ? layer.geojson.features?.[0] : layer?.geojson;
  const geometry = feature?.type === "Feature" ? feature.geometry : feature;
  const coordinate = geometry?.type === "MultiPolygon" ? geometry.coordinates?.[0]?.[0]?.[0] : geometry?.coordinates?.[0]?.[0];
  if (!coordinate) return null;
  try { projectPoint(coordinate.slice(0, 2)); return coordinate.slice(0, 2); } catch (_) { return null; }
}

export function geographicBounds(features, points = []) {
  const coordinates = [];
  const visit = (value) => {
    if (typeof value?.[0] === "number") coordinates.push(value);
    else if (Array.isArray(value)) value.forEach(visit);
  };
  features.forEach((feature) => visit(feature.geometry.coordinates));
  points.forEach((point) => { try { projectPoint([point.longitude, point.latitude]);
    coordinates.push([point.longitude, Math.max(-85, Math.min(85, point.latitude))]); } catch (_) { /* invalid point */ } });
  if (!coordinates.length) return null;
  const bounds = [[Infinity, Infinity], [-Infinity, -Infinity]];
  coordinates.forEach(([lng, lat]) => {
    bounds[0][0] = Math.min(bounds[0][0], lng); bounds[0][1] = Math.min(bounds[0][1], lat);
    bounds[1][0] = Math.max(bounds[1][0], lng); bounds[1][1] = Math.max(bounds[1][1], lat);
  });
  return bounds;
}
