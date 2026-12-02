// NODE_PATH=../openimis-fe_js/node_modules node test/interactiveMap.test.js
const assert = require('assert');
const path = require('path');
const { JSDOM } = require('jsdom');
const dom = new JSDOM('<html><body></body></html>', { url: 'http://localhost', pretendToBeVisual: true });
global.window = dom.window; global.document = dom.window.document; global.navigator = dom.window.navigator;
const React = require('react');
const ReactDOM = require('react-dom');
const { act, Simulate } = require('react-dom/test-utils');
const { validateStyleMin } = require('@maplibre/maplibre-gl-style-spec');
const maps = [], markers = [], popups = [];
let unsupported = false;
class Map {
  constructor(options) {
    if (unsupported) throw new Error('WebGL unavailable');
    this.options = options; this.events = {}; this.sources = {}; this.layers = []; this.fits = [];
    this.options.container.classList.add('maplibregl-map');
    const style=document.createElement('style');
    style.textContent='.maplibregl-map { position: relative; overflow: hidden; }';
    document.head.append(style);
    this.style = { glyphs: 'https://example.invalid/fonts/{fontstack}/{range}.pbf', layers: [{ type: 'symbol', layout: { 'text-font': ['Noto Sans Regular'] } }] };
    this.canvas = document.createElement('canvas'); this.rendered = []; maps.push(this);
    this.touchZoomRotate = { disableRotation: () => { this.rotationDisabled = true; } };
  }
  on(event, layer, callback) { this.events[`${event}:${typeof layer === 'string' ? layer : ''}`] = callback || layer; }
  addControl(control) { if (control.options?.container) this.fullscreenContainer = control.options.container; }
  getCanvas() { return this.canvas; } isStyleLoaded() { return true; }
  getStyle() { return this.removed ? undefined : this.style; }
  getContainer() { return this.options.container; }
  isSourceLoaded(id) { return !!this.sources[id]; }
  querySourceFeatures(id) { return this.sources[id]?.data.features || []; }
  project() { return {x:0,y:0}; }
  off(event, callback) { if(this.events[event+':']===callback) delete this.events[event+':']; }
  removeLayer(id) { this.layers=this.layers.filter(layer=>layer.id!==id); }
  removeSource(id) { delete this.sources[id]; } getLayer(id) { return this.layers.find(layer => layer.id === id); }
  addSource(id, source) { this.sources[id] = { ...source, setData(data) { this.data = data; } }; }
  getSource(id) { return this.sources[id]; } addLayer(layer) { this.layers.push(layer); }
  setLayoutProperty(id, name, value) { this.getLayer(id).layout[name] = value; }
  queryRenderedFeatures() { return this.rendered; }
  fitBounds(bounds) { this.fits.push(bounds); }
  setStyle(style) { this.style = style; this.sources = {}; this.layers = []; }
  remove() { this.removed = (this.removed || 0) + 1; popups.filter(popup => popup.map === this && !popup.removed).forEach(popup => popup.remove()); } resize() {}
}
class Marker {
  constructor(options) { this.button = options.element; markers.push(this); }
  setLngLat(coordinates) { this.coordinates = coordinates; return this; }
  addTo(map) { map.options.container.append(this.button); return this; }
  remove() { this.removed = true; this.button.remove(); }
}
class Popup {
  constructor(options) { this.options = options; this.events = {}; popups.push(this); }
  setLngLat(coordinates) { this.coordinates = coordinates; return this; }
  setDOMContent(content) { this.content = content; return this; }
  addTo(map) { this.map = map; map.options.container.append(this.content); return this; }
  on(event, callback) { this.events[event] = callback; return this; }
  remove() { this.removed = true; this.content.remove(); this.events.close?.(); }
}
const stub = { Map, Marker, Popup, NavigationControl: class {}, FullscreenControl: class { constructor(options) { this.options = options; } }, ScaleControl: class {} };
let chosen = null, failed = false;
const { default: InteractiveMap } = require('./load')(path.resolve(__dirname, '../src/geo/InteractiveMap.js'), {
  'maplibre-gl': stub, 'maplibre-gl/dist/maplibre-gl.css': {},
  '@openimis/fe-core': { useModulesManager: () => ({ getConf: (module, key, fallback) => fallback }),
    useTranslations: () => ({ formatDateTimeFromISO: value => `Host date: ${value}` }) }
});
const polygon = { type: 'Polygon', coordinates: [[[33, -15], [34, -15], [34, -14], [33, -15]]] };
const district = { id: 'district', name: 'Dedza boundary', color: '#1565c0',
  geojson: { type: 'Polygon', coordinates: [[[32, -16], [35, -16], [35, -13], [32, -16]]] } };
const micro = { id: 'micro', name: 'MTANTHO (source-area association)', color: '#008577', selectable: true, geojson: polygon,
  reference: { id: 'micro', name: 'MTANTHO', kind: 'micro_catchment', code: '213009', matched: true, sourceInstance: 'local-survey', externalId: '265' },
  publication: { status: 'available', revision: '1', observedRevision: '2', refreshStatus: 'delivery_failed',
    relation: 'source_area_association', source: 'survey-catchments', importedAt: '2026-11-27T08:00:00Z' } };
const layers = [district, micro];
const households = [
  { id: 'h1', name: 'Household 1', code: 'H1', kind: 'household', latitude: -14.5, longitude: 33.5 },
  { id: 'h2', name: 'Household 2', code: 'H2', kind: 'household', latitude: -14.5, longitude: 33.5 }
];
const root = document.createElement('div'); document.body.append(root);
const render = (props = {}) => act(() => { ReactDOM.render(React.createElement(InteractiveMap, {
  layers, householdPoints: households, focusLayerId: 'micro', selectedLayerId: 'micro',
  styleUrl: 'https://tiles.openfreemap.org/styles/liberty', compactLegend: true,
  projectControl: React.createElement('span', { 'data-project-control': true }, 'Explore catchment projects'),
  onSelectLayer: id => { chosen = id; }, onUnavailable: () => { failed = true; }, ...props
}), root); });
const clickButton = label => act(() => { [...root.querySelectorAll('button')].find(button => button.textContent === label).click(); });
const checkbox = label => [...root.querySelectorAll('label')].find(row => row.textContent === label)?.querySelector('input');
const toggle = label => act(() => { assert(checkbox(label), label); checkbox(label).click(); });
const clickBoundary = id => act(() => {
  maps[0].rendered = [{ properties: { id, selectable: id === 'micro' } }];
  maps[0].events['click:']({ point: { x: 100, y: 100 }, lngLat: { lng: 33.5, lat: -14.5 } });
});
render();
act(() => maps[0].events['style.load:']());
assert.equal(failed, false);
assert.equal(window.getComputedStyle(maps[0].options.container).width, '100%');
assert.equal(window.getComputedStyle(maps[0].options.container).height, '100%', 'Map sizing remains explicit after MapLibre CSS changes positioning');
assert.equal(maps[0].options.dragRotate, false);
assert.equal(maps[0].rotationDisabled, true);
assert.equal(maps[0].layers.length, 4);
const styleErrors = validateStyleMin({ version: 8, glyphs: maps[0].style.glyphs,
  sources: Object.fromEntries(Object.entries(maps[0].sources).map(([id,{setData,...source}])=>[id,source])), layers: maps[0].layers });
assert.deepEqual(styleErrors.map(error => error.message), [], 'The real MapLibre style validator accepts boundary and label expressions');
assert.deepEqual(maps[0].fits[0], [[33, -15], [34, -14]]);
assert(maps[0].fullscreenContainer.contains(root.querySelector('[aria-label="Map layers and legend"]')));
assert(root.querySelector('[aria-label="Map layers and legend"] [data-project-control]'));
assert.equal(maps[0].getSource('coremis-boundaries').data.features[1].properties.label, 'MTANTHO\nsource-area association');
assert(root.querySelector('[aria-label="Boundary publication details"]').textContent.includes('Previous version shown'));
assert(root.textContent.includes('Shown version 1'));
assert(root.textContent.includes('Host date: 2026-11-27T08:00:00Z'));
assert.equal(markers.length, 1); assert.equal(markers[0].button.textContent, '2');
clickButton('Fit all layers');
assert.deepEqual(maps[0].fits.at(-1), [[32, -16], [35, -13]]);
clickButton('Fit map');
assert.deepEqual(maps[0].fits.at(-1), [[33, -15], [34, -14]]);
act(() => { markers[0].button.click(); });
assert(!root.querySelector('[aria-label="Boundary publication details"]'));
assert(root.querySelector('[aria-label="Geographic point details"]').textContent.includes('Household 1'));
assert.equal(root.querySelectorAll('select option').length, 2);
act(() => Simulate.change(root.querySelector('select'), { target: { value: 'h2' } }));
assert(root.querySelector('[aria-label="Geographic point details"]').textContent.includes('Household 2'));
clickBoundary('micro');
assert.equal(chosen, 'micro');
assert(!root.querySelector('[aria-label="Geographic point details"]'));
assert(root.querySelector('[aria-label="Boundary publication details"]').textContent.toLowerCase().includes('source-area association'));
// Hiding a layer closes its popup, leaves household data untouched, and removes its geometry from the renderer.
toggle('Boundaries');
assert.equal(maps[0].getSource('coremis-boundaries').data.features.length, 0);
assert(!root.querySelector('[aria-label="Boundary publication details"]'));
assert(checkbox('Catchment names').disabled);
assert.equal(markers[0].removed, undefined);
clickBoundary('micro');
assert(!root.querySelector('[aria-label="Boundary publication details"]'));
toggle('Boundaries');
toggle('Catchment names');
assert.equal(maps[0].getLayer('coremis-labels').layout.visibility, 'none');
toggle('Catchment names');
assert.equal(maps[0].getLayer('coremis-labels').layout.visibility, 'visible');
toggle(micro.name);
assert.equal(maps[0].getSource('coremis-boundaries').data.features.length, 1);
toggle(micro.name);
clickBoundary('district');
assert(root.querySelector('[aria-label="Boundary publication details"]').textContent.includes('Dedza boundary'));
assert.equal(chosen, 'micro', 'District inspection does not change the catchment filter');
clickButton('Close');
assert(!root.querySelector('[aria-label="Boundary publication details"]'));
clickBoundary('micro');
act(() => { Simulate.keyDown(root.querySelector('[aria-label="Boundary publication details"]'), { key: 'Escape' }); });
assert(!root.querySelector('[aria-label="Boundary publication details"]'), 'Escape inside the popup closes it without changing the catchment selection');
clickButton('Layers and legend');
assert.equal(root.querySelector('[aria-label="Map layers and legend"] input'), null);
clickButton('Layers and legend');
assert(checkbox('Boundaries').checked);
clickBoundary('micro');
const popupCount = popups.length;
const hostile = { ...micro, reference: { ...micro.reference, name: 'MTANTHO <img src=x onerror="window.injected=true">' } };
render({ layers: [district, hostile] });
assert.equal(popups.length, popupCount, 'Metadata refresh retains the current popup and updates its React content');
assert(root.querySelector('[aria-label="Boundary publication details"]').textContent.includes('<img'));
assert.equal(root.querySelector('img'), null);
render({ layers: [district] });
assert(!root.querySelector('[aria-label="Boundary publication details"]'), 'Removing a publication removes its popup');
assert.equal(maps.length, 1, 'Data updates retain the map');
render({ householdPoints: [] });
assert(markers.filter(marker => marker.coordinates).every(marker => marker.removed));
assert(!root.querySelector('[aria-label="Geographic point details"]'));
render({ projectControl: null, onSelectLayer: undefined });
assert(!root.querySelector('[data-project-control]'));
chosen = null;
clickBoundary('micro');
assert.equal(chosen, null, 'Pinned project maps inspect without changing their project/catchment link');
assert(root.querySelector('[aria-label="Boundary publication details"]'));
// Failed style swaps to a local blank style: overlays/popups survive without requesting label fonts.
maps[0].isStyleLoaded = () => false;
act(() => maps[0].events['error:']());
assert.equal(maps[0].style.version, 8);
assert(root.textContent.includes('plain background'));
act(() => maps[0].events['style.load:']());
assert(maps[0].getSource('coremis-boundaries'));
assert.equal(maps[0].getSource('coremis-boundaries').data.features.length, 2);
assert(!maps[0].getLayer('coremis-labels'));
assert(checkbox('Catchment names').disabled);
assert(root.querySelector('[aria-label="Boundary publication details"]'));
act(() => { ReactDOM.unmountComponentAtNode(root); });
assert.equal(maps[0].removed, 1);
assert(popups.every(popup => popup.removed), 'No popup portals remain after unmount');
act(() => { maps[0].events['error:'](); maps[0].events['style.load:'](); });
assert.equal(root.children.length, 0, 'Late style/error callbacks cannot revive a removed map');
unsupported = true;
render();
assert.equal(failed, true, 'Unsupported WebGL reports fallback availability');
act(() => { ReactDOM.unmountComponentAtNode(root); });
dom.window.close();
console.log('Interactive renderer checks passed: layer panel, labels, publication/household popups, selection, safe text, visibility, pinned project scope, fallback and cleanup.');
process.exit(0);
