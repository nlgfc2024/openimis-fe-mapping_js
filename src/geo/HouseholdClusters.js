import { useEffect, useRef } from "react";

const SOURCE = "coremis-households";
const LAYER = "coremis-household-locations";
export function householdClusterData(groups) {
  return { type: "FeatureCollection", features: groups.map((group) => ({ type: "Feature",
    geometry: { type: "Point", coordinates: [group.members[0].longitude, Math.max(-85, Math.min(85, group.members[0].latitude))] },
    properties: { group_id: group.id, household_count: group.members.length } })) };
}

// Reuse MapLibre's worker-based spatial index. HTML markers retain keyboard
// access and readable counts even when the background font service is offline.
export default function HouseholdClusters({ map, library, groups, onSelect, onError }) {
  const callbacks = useRef({ onSelect, onError });
  callbacks.current = { onSelect, onError };
  useEffect(() => {
    if (!groups.length) return undefined;
    let active = true;
    const byId = new Map(groups.map((group) => [group.id, group]));
    const markers = new Map();
    map.addSource(SOURCE, { type: "geojson", data: householdClusterData(groups), maxzoom: 24,
      cluster: true, clusterRadius: 50, clusterMaxZoom: 22,
      clusterProperties: { household_count: ["+", ["get", "household_count"]] } });
    // A rendered layer makes source tiles available to querySourceFeatures.
    // Buttons below draw the symbols; source properties contain no household details.
    map.addLayer({ id: LAYER, source: SOURCE, type: "circle", paint: { "circle-opacity": 0 } });
    const open = async (feature) => {
      try {
        const properties = feature.properties;
        if (!properties.cluster) {
          const group = byId.get(properties.group_id);
          if (active && group) callbacks.current.onSelect(group);
          return;
        }
        const source = map.getSource(SOURCE);
        const zoom = await source.getClusterExpansionZoom(properties.cluster_id);
        if (!active) return;
        if (zoom <= map.getMaxZoom()) {
          map.easeTo({ center: feature.geometry.coordinates, zoom, duration: 450 });
          return;
        }
        const leaves = await source.getClusterLeaves(properties.cluster_id, properties.point_count, 0);
        if (!active) return;
        if (leaves.length !== properties.point_count) throw new Error("Incomplete cluster");
        const members = leaves.flatMap((leaf) => byId.get(leaf.properties.group_id)?.members || []);
        if (members.length !== properties.household_count) throw new Error("Changed cluster");
        callbacks.current.onSelect({ id: `cluster:${properties.cluster_id}`, members, spatial: true });
      } catch (_) {
        if (active) callbacks.current.onError("This household cluster could not be opened. Refresh the map to retry.");
      }
    };
    const update = () => {
      if (!active || !map.isSourceLoaded(SOURCE)) return;
      const visible = new Set();
      const container = map.getContainer();
      map.querySourceFeatures(SOURCE).forEach((feature) => {
        const properties = feature.properties;
        const id = properties.cluster ? `cluster:${properties.cluster_id}` : `group:${properties.group_id}`;
        if (visible.has(id)) return;
        const position = map.project(feature.geometry.coordinates);
        if (container.clientWidth && (position.x < -35 || position.y < -35
            || position.x > container.clientWidth + 35 || position.y > container.clientHeight + 35)) return;
        visible.add(id);
        if (markers.has(id)) return;
        const count = properties.household_count;
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = count > 1 ? String(count) : "";
        button.setAttribute("aria-label", properties.cluster ? `${count} households in this cluster. Select to zoom in.`
          : count > 1 ? `${count} households at the same stored location. Select to choose a household.` : byId.get(properties.group_id)?.members[0].name || "Household location");
        Object.assign(button.style, { width: count > 1 ? "36px" : "18px", height: count > 1 ? "36px" : "18px",
          borderRadius: "50%", border: "2px solid white", boxShadow: "0 1px 4px #555", cursor: "pointer",
          color: "white", fontWeight: "bold", background: properties.cluster ? "#17643a" : "#008577" });
        button.addEventListener("click", (event) => { event.stopPropagation(); open(feature); });
        markers.set(id, new library.Marker({ element: button }).setLngLat(feature.geometry.coordinates).addTo(map));
      });
      markers.forEach((marker, id) => { if (!visible.has(id)) { marker.remove(); markers.delete(id); } });
    };
    map.on("render", update);
    update();
    return () => {
      active = false;
      map.off("render", update);
      markers.forEach((marker) => marker.remove());
      if (map.getStyle()) {
        if (map.getLayer(LAYER)) map.removeLayer(LAYER);
        if (map.getSource(SOURCE)) map.removeSource(SOURCE);
      }
    };
  }, [map, library, groups]);
  return null;
}
