import React, { useEffect, useMemo, useRef, useState } from "react";
import { Box, Button, TextField, Typography, useMediaQuery } from "@material-ui/core";
import { makeStyles } from "@material-ui/core/styles";
import { useModulesManager, useTranslations } from "@openimis/fe-core";
import { boundaryAnchor, boundaryFeatures, geographicBounds } from "./mapFeatures";
import { projectPoint } from "./geometry";
import { householdMarkerGroups } from "./householdMarkers";
import HouseholdClusters from "./HouseholdClusters";
import MapToolbar from "./MapToolbar";
import MapInformation from "./MapInformation";
import MapLayerPanel from "./MapLayerPanel";
import MapPopup from "./MapPopup";
import PublicationStatus from "./PublicationStatus";

const EMPTY = [];
const BLANK = { version: 8, sources: {}, layers: [{ id: "background", type: "background", paint: { "background-color": "#f0f5f8" } }] };
const useStyles = makeStyles((theme) => ({
  stage: { position: "relative", height: "min(65vh, 650px)", minHeight: 380, width: "100%", border: `1px solid ${theme.palette.divider}`, borderRadius: 10, overflow: "hidden", boxShadow: theme.shadows[2],
    background: theme.palette.background.default,
    "& .maplibregl-ctrl-group": { background: theme.palette.primary.main, borderRadius: 8 },
    "& .maplibregl-ctrl-group button": { backgroundColor: theme.palette.primary.main },
    "& .maplibregl-ctrl-group button:hover": { backgroundColor: theme.palette.primary.dark },
    "& .maplibregl-ctrl-icon": { filter: theme.palette.getContrastText(theme.palette.primary.main) === "#fff" ? "brightness(0) invert(1)" : "brightness(0)" },
    "&:fullscreen": { height: "100vh", minHeight: 0 },
    "& .maplibregl-popup": { zIndex: 3 }, "& .maplibregl-popup-content": { borderRadius: 6 } },
  // MapLibre adds position:relative when its CSS loads. Explicit dimensions
  // must fill the stage independently of stylesheet order or positioning.
  canvas: { width: "100%", height: "100%" },
}));

export default function InteractiveMap({ layers = EMPTY, points = EMPTY, householdPoints = EMPTY,
  focusLayerId, focusRequest, selectedLayerId, onSelectLayer, compactLegend, projectControl, styleUrl, onUnavailable }) {
  const classes = useStyles();
  const stage = useRef(null), container = useRef(null), instance = useRef(null), library = useRef(null), styleReady = useRef(false);
  const selectLayer = useRef(onSelectLayer);
  selectLayer.current = onSelectLayer;
  const manager = useModulesManager();
  const { formatDateTimeFromISO } = useTranslations("mapping", manager);
  const smallScreen = useMediaQuery("(max-width:600px)");
  const [panelOpen, setPanelOpen] = useState(!smallScreen);
  const [ready, setReady] = useState(0), [warning, setWarning] = useState("");
  const [hidden, setHidden] = useState({}), [showBoundaries, setShowBoundaries] = useState(true);
  const [showLabels, setShowLabels] = useState(true), [labelsAvailable, setLabelsAvailable] = useState(null);
  const [showPoints, setShowPoints] = useState(true), [showHouseholds, setShowHouseholds] = useState(true);
  const [selectedId, setSelectedId] = useState(null), [boundarySelection, setBoundarySelection] = useState(null);
  const [clusterSelection, setClusterSelection] = useState(null);
  const [clusterError, setClusterError] = useState("");
  const [fitAll, setFitAll] = useState(false);
  const visibleLayers = useMemo(() => layers.filter((layer) => showBoundaries && !hidden[layer.id]), [layers, showBoundaries, hidden]);
  const visibleLayerRef = useRef(visibleLayers);
  visibleLayerRef.current = visibleLayers;
  const prepared = useMemo(() => boundaryFeatures(visibleLayers, selectedLayerId), [visibleLayers, selectedLayerId]);
  const visiblePoints = useMemo(() => [...(showPoints ? points : EMPTY), ...(showHouseholds ? householdPoints : EMPTY)]
    .filter((point) => { try { projectPoint([point.longitude, point.latitude]); return true; } catch (_) { return false; } }),
  [showPoints, points, showHouseholds, householdPoints]);
  const groups = useMemo(() => householdMarkerGroups(visiblePoints), [visiblePoints]);
  const householdGroups = useMemo(() => groups.filter((group) => group.members[0].kind === "household"), [groups]);
  const selectedGroup = clusterSelection?.scope === householdPoints && clusterSelection.members.some((point) => point.id === selectedId) ? clusterSelection : groups.find((group) => group.members.some((point) => point.id === selectedId));
  const selected = selectedGroup?.members.find((point) => point.id === selectedId);
  const inspectedBoundary = visibleLayers.find((layer) => layer.id === boundarySelection?.id);
  const selectedBoundary = layers.find((layer) => layer.id === selectedLayerId);
  const selectedAnchorKey = JSON.stringify(boundaryAnchor(selectedBoundary));
  const focused = prepared.data.features.filter((feature) => feature.properties.id === String(focusLayerId));
  const bounds = geographicBounds(!fitAll && focused.length ? focused : prepared.data.features, !fitAll && focused.length ? EMPTY : visiblePoints);
  const boundsKey = JSON.stringify(bounds);
  const fit = (all = fitAll) => {
    const extent = geographicBounds(!all && focused.length ? focused : prepared.data.features,
      !all && focused.length ? EMPTY : visiblePoints);
    const padding = panelOpen && stage.current?.clientWidth >= 640 ? { top: 45, right: 60, bottom: 45, left: 270 } : 45;
    if (instance.current && extent) instance.current.fitBounds(extent, { padding, maxZoom: 16, duration: 450 });
  };
  const closeBoundary = () => {
    if (!instance.current) return;
    setBoundarySelection(null); instance.current.getCanvas().focus?.({ preventScroll: true });
  };
  const closePoint = () => {
    if (!instance.current) return;
    setSelectedId(null); instance.current.getCanvas().focus?.({ preventScroll: true });
  };
  useEffect(() => { setClusterError(""); }, [householdPoints]);
  useEffect(() => { if (smallScreen) setPanelOpen(false); }, [smallScreen]);
  useEffect(() => { setFitAll(false); }, [focusLayerId, focusRequest]);
  useEffect(() => {
    const position = JSON.parse(selectedAnchorKey);
    if (selectedLayerId && position) {
      setBoundarySelection((current) => current?.id === selectedLayerId ? current : { id: selectedLayerId, position });
      setSelectedId(null);
    } else setBoundarySelection(null);
  }, [selectedLayerId, selectedAnchorKey, focusRequest]);
  useEffect(() => {
    if (boundarySelection && !inspectedBoundary) setBoundarySelection(null);
    if (selectedId && !selected) setSelectedId(null);
  }, [boundarySelection, inspectedBoundary, selectedId, selected]);

  useEffect(() => {
    let map, timer, observer, alive = true, usingBlank = false;
    styleReady.current = false;
    setLabelsAvailable(null);
    try {
      const maplibre = require("maplibre-gl");
      require("maplibre-gl/dist/maplibre-gl.css");
      library.current = maplibre;
      map = new maplibre.Map({ container: container.current, style: styleUrl || BLANK,
        center: [34, -14], zoom: 6, attributionControl: true, renderWorldCopies: false,
        dragRotate: false, pitchWithRotate: false, touchPitch: false, maxPitch: 0 });
      instance.current = map;
      map.touchZoomRotate.disableRotation();
      map.addControl(new maplibre.NavigationControl({ showCompass: false }), "top-right");
      map.addControl(new maplibre.FullscreenControl({ container: stage.current }), "top-right");
      map.addControl(new maplibre.ScaleControl({ unit: "metric" }), "bottom-left");
      const blank = () => {
        if (!alive || usingBlank) return;
        usingBlank = true;
        styleReady.current = false;
        setReady(0);
        setLabelsAvailable(false);
        setWarning("The background map could not be loaded. CoreMIS layers remain available on a plain background.");
        map.setStyle(BLANK);
      };
      map.on("style.load", () => {
        if (!alive) return;
        clearTimeout(timer);
        styleReady.current = true;
        setLabelsAvailable(!!map.getStyle().glyphs); setReady((value) => value + 1);
      });
      map.on("error", () => {
        if (!alive) return;
        if (!map.isStyleLoaded()) blank();
        else setWarning("Some background map resources could not be loaded. CoreMIS layers remain available.");
      });
      timer = setTimeout(() => { if (!map.isStyleLoaded()) blank(); }, 15000);
      const hit = (event) => {
        if (!alive || !styleReady.current) return null;
        const ids = ["coremis-labels", "coremis-fill"].filter((id) => map.getLayer(id));
        if (!ids.length) return null;
        const features = map.queryRenderedFeatures(event.point, { layers: ids });
        const feature = features.find((row) => row.properties.selectable === true || row.properties.selectable === "true") || features[0];
        return visibleLayerRef.current.find((layer) => String(layer.id) === feature?.properties.id);
      };
      map.on("click", (event) => {
        const layer = hit(event);
        if (!layer) { setBoundarySelection(null); return; }
        const position = [event.lngLat.lng, event.lngLat.lat];
        setBoundarySelection({ id: layer.id, position });
        setSelectedId(null);
        if (layer.selectable) selectLayer.current?.(layer.id);
      });
      map.on("mousemove", (event) => { map.getCanvas().style.cursor = hit(event) ? "pointer" : ""; });
      const resize = () => {
        map.resize();
        if (stage.current?.clientWidth > 0 && stage.current.clientWidth < 640) setPanelOpen(false);
      };
      resize();
      if (typeof ResizeObserver !== "undefined") { observer = new ResizeObserver(resize); observer.observe(container.current); }
    } catch (_) {
      clearTimeout(timer);
      observer?.disconnect();
      map?.remove();
      map = null;
      instance.current = null;
      onUnavailable();
    }
    return () => { alive = false; clearTimeout(timer); observer?.disconnect(); instance.current = null; map?.remove(); };
  }, [styleUrl]);

  useEffect(() => {
    const map = instance.current;
    if (!ready || !map || !styleReady.current) return;
    if (!map.getSource("coremis-boundaries")) {
      map.addSource("coremis-boundaries", { type: "geojson", data: prepared.data });
      map.addLayer({ id: "coremis-fill", source: "coremis-boundaries", type: "fill", paint: {
        "fill-color": ["get", "color"], "fill-opacity": ["case", ["get", "selected"], 0.25, 0.09] } });
      map.addLayer({ id: "coremis-line", source: "coremis-boundaries", type: "line", paint: {
        "line-color": ["get", "color"], "line-width": ["case", ["get", "selected"], 4, 2] } });
      if (map.getStyle().glyphs) {
        const font = map.getStyle().layers.find((layer) => layer.type === "symbol"
          && Array.isArray(layer.layout?.["text-font"]) && layer.layout["text-font"].every((name) => typeof name === "string"))?.layout["text-font"] || ["Noto Sans Regular"];
        map.addLayer({ id: "coremis-labels", source: "coremis-boundaries", type: "symbol", filter: ["==", ["get", "selectable"], true],
          layout: { "text-field": ["get", "label"], "text-font": font, "text-size": ["case", ["get", "selected"], 14, 12],
            "text-max-width": 12, "text-padding": 5, "text-allow-overlap": false },
          paint: { "text-color": "#123c43", "text-halo-color": "#ffffff", "text-halo-width": 2 } });
      }
    } else map.getSource("coremis-boundaries").setData(prepared.data);
    if (map.getLayer("coremis-labels")) map.setLayoutProperty("coremis-labels", "visibility", showLabels && showBoundaries ? "visible" : "none");
  }, [ready, prepared, showLabels, showBoundaries]);
  useEffect(() => { if (ready) fit(); }, [ready, boundsKey, fitAll, focusRequest]);
  useEffect(() => {
    if (!ready || !instance.current) return undefined;
    const markers = groups.filter((group) => group.members[0].kind !== "household").map((group) => {
      const point = group.members[0], counted = group.members.length > 1;
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = counted ? String(group.members.length) : "";
      button.setAttribute("aria-label", counted ? `${group.members.length} households at the same stored location` : point.name);
      Object.assign(button.style, { width: counted ? "34px" : "18px", height: counted ? "34px" : "18px",
        borderRadius: "50%", border: "2px solid white", boxShadow: "0 1px 4px #555", cursor: "pointer",
        color: "white", fontWeight: "bold", background: point.kind === "household" ? "#008577" : "#6a1b9a" });
      button.addEventListener("click", (event) => { event.stopPropagation(); setSelectedId(point.id); setBoundarySelection(null); });
      return new library.current.Marker({ element: button }).setLngLat([point.longitude, Math.max(-85, Math.min(85, point.latitude))]).addTo(instance.current);
    });
    return () => markers.forEach((marker) => marker.remove());
  }, [ready, groups]);

  return <Box>
    <MapToolbar onZoomIn={() => instance.current?.zoomIn()} onZoomOut={() => instance.current?.zoomOut()}
      onFit={() => { setFitAll(false); fit(false); }}
      onFitAll={focusLayerId ? () => { setFitAll(true); fit(true); } : undefined} />
    {warning && <Typography role="status">{warning}</Typography>}
    {clusterError && <Typography role="alert" color="error">{clusterError}</Typography>}
    {prepared.errors.map((error) => <Typography key={error} role="alert" color="error">{error}</Typography>)}
    <div ref={stage} className={classes.stage}>
      <div ref={container} role="region" aria-label="Interactive geographic boundary and household map" className={classes.canvas} />
      {ready > 0 && styleReady.current && <HouseholdClusters map={instance.current} library={library.current} groups={householdGroups}
        onError={setClusterError} onSelect={(group) => {
          setClusterSelection(group.spatial ? { ...group, scope: householdPoints } : null);
          setSelectedId(group.members[0].id); setBoundarySelection(null); setClusterError("");
        }} />}
      <MapLayerPanel open={panelOpen} onToggle={() => setPanelOpen((value) => !value)} layers={layers}
        selectedLayerId={selectedLayerId} hidden={hidden} onToggleLayer={(id) => setHidden((value) => ({ ...value, [id]: !value[id] }))}
        boundaries={showBoundaries} onBoundaries={() => setShowBoundaries((value) => !value)}
        labels={showLabels} onLabels={() => setShowLabels((value) => !value)} labelsAvailable={labelsAvailable}
        points={showPoints} onPoints={() => setShowPoints((value) => !value)}
        households={showHouseholds} onHouseholds={() => setShowHouseholds((value) => !value)} hasHouseholds={householdPoints.length > 0}
        projectControl={projectControl} compactLegend={compactLegend} />
      {ready > 0 && styleReady.current && inspectedBoundary && <MapPopup map={instance.current} library={library.current}
        position={boundarySelection.position} label="Boundary publication details" onClose={closeBoundary}>
        {inspectedBoundary.reference && inspectedBoundary.publication
          ? <PublicationStatus reference={inspectedBoundary.reference} result={inspectedBoundary.publication} loading={false} />
          : <Typography>{inspectedBoundary.name}</Typography>}
      </MapPopup>}
      {ready > 0 && styleReady.current && selected && <MapPopup map={instance.current} library={library.current}
        position={[selected.longitude, Math.max(-85, Math.min(85, selected.latitude))]} label="Geographic point details" onClose={closePoint}>
        {selectedGroup.members.length > 1 && <Typography variant="body2">
          {selectedGroup.spatial ? "Households in this map cluster. Coordinates below belong to the selected household." : `${selectedGroup.members.length} households share these exact stored coordinates.`}
        </Typography>}
        {selectedGroup.members.length > 1 && <TextField select fullWidth label={selectedGroup.spatial ? "Household in this cluster" : "Household at this location"} value={selectedId}
          inputProps={{ "aria-label": selectedGroup.spatial ? "Household in this cluster" : "Household at this location" }} SelectProps={{ native: true }} onChange={(event) => setSelectedId(event.target.value)}>
          {selectedGroup.members.map((point) => <option key={point.id} value={point.id}>{point.name} · {point.code}</option>)}
        </TextField>}
        <Typography><strong>{selected.name}</strong> · {selected.code}</Typography>
        <Typography variant="body2">Type: {selected.kind.replace(/_/g, " ")} · Source: {selected.sourceInstance}
          {selected.externalId && ` · Source ID: ${selected.externalId}`}</Typography>
        <Typography variant="body2">Latitude: {selected.latitude} · Longitude: {selected.longitude} · Coordinate status: {selected.pointStatus || "not specified"}</Typography>
        <Typography variant="body2">Last imported: {selected.syncedAt ? formatDateTimeFromISO(selected.syncedAt) : "unknown"}</Typography>
        {selected.kind === "household" && <>
          <Typography variant="body2">Household GPS; this is not an individual measurement or evidence of polygon coverage.</Typography>
          <Typography variant="body2">Source accuracy: {selected.accuracy ?? "unspecified"} · Source elevation: {selected.elevation ?? "unspecified"}</Typography>
        </>}
      </MapPopup>}
    </div>
    <MapInformation limitedLatitude={visiblePoints.some((point) => Math.abs(point.latitude) > 85)} />
  </Box>;
}
