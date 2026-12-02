# Interactive CoreMIS mapping dashboard

Work branch: `feature/interactive-mapping-dashboard`.

## Development chunks

1. **Interactive map foundation (implemented):** MapLibre GL JS, OpenFreeMap Liberty, mouse/touch navigation, zoom, fullscreen, metric scale, full published boundary rendering, selected-catchment fitting, household location selection and fallback rendering.
2. **Dashboard layout and layer exploration (implemented):** integrate the layer legend into the map, add persistent boundary popups/labels and reuse existing CoreMIS filters and project selection. Keep no-geometry catchments searchable and source-area associations explicitly labelled.
3. **Authorised household clustering (implemented):** aggregate nearby locations across the complete authorised selection, with numbered clusters and zoom expansion. Retain a chooser for households with identical coordinates; never modify source GPS. Add authorised project/village fields only where the host records support them.
4. **Summary cards (implemented):** add server-calculated scoped beneficiary, household, usable-GPS and active-project counts. Define enrolled-person gender counts separately from household locations; do not use the current marker page as the total. Add payment/attendance details only after checking their host record links and rights.
5. **Acceptance and release:** verify the live basemap, low connectivity, access restrictions, larger districts, touch navigation and publication lifecycle; update release documentation.

The illustration is a layout reference. Do not introduce its sample statistics, invented locations or drawn polygons into production records.

## Architecture

MSR transport, credentials and synchronization remain in `msr_etl`. Mapping continues to read local, authorised CoreMIS GraphQL data. The first two chunks change only the frontend Mapping repository. The third adds the complete household point feed in the backend Mapping repository, and the fourth adds scoped programme summary aggregates. Both the standalone dashboard and the project's Boundary map consume the same renderer.

Boundary coordinates are not clipped to district outlines or moved. Selection fits the published catchment geometry. Without a selected drawable catchment the map fits all visible geometry and points. Source-area associations keep their relation labels. CoreMIS permissions and explicit micro-catchment matches remain unchanged.

Household locations now use the complete authorised project feed, with a 50,000-record limit that rejects oversized selections rather than truncating them. MapLibre clusters nearby GPS groups with weights for actual household counts. Identical coordinates keep their chooser. Geographic reference points remain paginated independently. Household GPS does not establish catchment membership or constitute an individual GPS measurement.

## Layers, names and publication popups

The map uses the existing Material UI controls and CoreMIS publication status component. Its collapsible **Layers and legend** panel controls boundaries, catchment names, geographic reference points and enrolled household locations, with a scrollable list of individual boundary visibility switches. The project exploration control is the existing permission-guarded control, moved into the panel; it does not introduce a project geometry or point layer.

The panel starts collapsed on narrow map containers. Fullscreen includes the panel, popups and map controls. The map remains north up. The existing district/catchment filters and source-area association labels are retained.

Available catchment names are drawn from their polygon geometry using the background style's font service. Labels retain the source-area association qualifier; MapLibre collision handling may suppress overlapping labels until zoomed closer. These are display labels, not new GPS coordinates. If fonts are unavailable, labels are disabled while the searchable catchment list and publication popups remain usable.

Clicking a catchment or its label selects it and opens a persistent publication popup. Choosing a catchment with available geometry in the existing filter also opens its publication popup. Catchments without geometry retain their searchable entries and inline publication details. District inspection opens a popup without changing the catchment/project scope. Pinned project maps continue to inspect only their available authorised layers without changing the project link. A popup opened from the dropdown uses a published boundary vertex as its display anchor; it does not create a location record.

Publication popups reuse `PublicationStatus`: accepted versus observed revisions, source/relation, import/acceptance dates, match status and retained-boundary warnings keep their existing meanings. The popup reads already loaded CoreMIS metadata and does not call MSR. Closing it leaves the selection intact; hiding/removing its boundary closes the popup.

Clicking a household location opens the existing authorised household details in an on-map popup, including the chooser for coincident GPS records. Point and boundary popups are mutually exclusive. Names and other source text are rendered through React and `setDOMContent`, never executable HTML. Popups update when local metadata changes and are removed when their records leave the displayed scope. Their controls work in fullscreen and support Escape when focus is inside the popup.

## Configuration

The shared frontend module configuration accepts:

| Key | Default | Purpose |
| --- | --- | --- |
| `interactiveMapEnabled` | `true` | Enable the interactive renderer. Set false to use the previous SVG renderer. |
| `basemapStyleUrl` | `https://tiles.openfreemap.org/styles/liberty` | Public MapLibre style URL. Set to an empty string for an interactive plain background. |

The style is configurable without changing the importer or recreating geographic data. There is no API key. Keep provider/data attribution visible; MapLibre displays the style's attribution automatically.

Roads, rivers, settlements and other map labels depend on OpenStreetMap coverage and the chosen style/zoom. Hill names may appear where supplied; this chunk does not add shaded relief, satellite imagery or a terrain elevation service. Published CoreMIS boundaries and household GPS are the authoritative overlay data, independently of background labels.

The browser requests public styles, tiles, fonts and sprites from the provider and any URLs referenced by the configured style. Provider requests disclose ordinary connection information and requested map areas; private household properties and CoreMIS geometry are not uploaded to that provider. Check deployment CSP/network policy permits the configured public assets and MapLibre workers (`worker-src blob:` where applicable).

If WebGL is unavailable, the previous SVG map is retained. If the background style fails or does not load within 15 seconds, a local blank style is used so CoreMIS overlays remain available. Offline basemap caching is not implemented.

## Validation

```sh
npm test
npm run build
NODE_PATH=../openimis-fe_js/node_modules node test/summary.test.js
NODE_PATH=../openimis-fe_js/node_modules node test/householdClusters.test.js
NODE_PATH=../openimis-fe_js/node_modules node test/interactiveMap.test.js
NODE_PATH=../openimis-fe_js/node_modules node test/ui.test.js
NODE_PATH=../openimis-fe_js/node_modules node test/districtOverview.test.js
```

The interactive-renderer test uses a MapLibre stub to verify integration and failure handling; it does not establish real WebGL or internet tile delivery.

Browser acceptance:

1. Open Dashboards → Mapping dashboard and select Dedza. Check the public basemap and attribution, district outline and available catchments.
2. Drag, scroll, use keyboard navigation, zoom controls, scale and fullscreen. Resize the window.
3. Select MTANTHO from the existing CoreMIS filter or map polygon; confirm its actual extent is fitted and its source-area association label retained. Use Back to district.
4. Expand Layers and legend. Toggle boundaries, catchment names, individual boundaries and household locations. Verify hidden geometry cannot be inspected and the catchment list remains available.
5. Click a catchment and then its name. Verify the CoreMIS filter follows the selection and publication revisions, relation, source, match and any retained-boundary warning appear in the popup. Close it without clearing the selection.
6. Open an authorised project and verify the same boundaries and household locations, including the chooser for coincident coordinates in an on-map popup. Check the controls and popup in fullscreen. Disable/re-enable project exploration to verify its existing household visibility behaviour.
7. Disable the public provider connection and reload. Confirm the plain-background fallback and overlay availability; disable WebGL to verify the SVG fallback.
8. Repeat with restricted project/GPS rights; private markers must remain unavailable according to existing CoreMIS access checks.

## References

- [OpenFreeMap quick start and attribution](https://openfreemap.org/quick_start/)
- [MapLibre GL JS documentation](https://maplibre.org/maplibre-gl-js/docs/)

## Map sizing regression

On 30 November 2026, a real headless Chromium check reproduced a blank map caused by a zero-height inner map container. MapLibre's late-loaded stylesheet sets `position: relative`, overriding the earlier positioning rule. An inset-only container consequently stopped stretching to fill the stage. The renderer now sets its container width and height explicitly to 100%.

The browser check measured the repaired container at 1000 × 585 pixels and displayed public basemap roads/settlements, a sample polygon, labels, controls, attribution and the publication popup. This used sample geography, independently of private project records. The interaction regression test also checks that percentage dimensions survive MapLibre's positioning CSS.

## Household clustering

`mappingProjectHouseholdLocations(projectId)` reads the complete authorised project household selection. View/project/GPS and host programme/household permissions remain required. The legacy paginated API is retained for existing consumers, but the map does not combine its pages or mistake a page for the project total. The usable-GPS count comes from the same full data read as the returned point list. An oversized or incomplete response clears the household layer and reports an error.

Exact coordinate groups are represented by weighted source features. Spatial clusters sum `household_count`, rather than counting distinct GPS pairs. Dark green circles expand when selected. Teal circles count households sharing exact GPS and open their chooser. A cluster that cannot expand beyond the maximum zoom offers its members for inspection, preserving each member's original coordinates. Counts represent households, not individuals.

The local MapLibre worker receives coordinates, group keys and weights. Household codes, names and quality details remain outside the worker feature properties. Accessible viewport buttons provide counts without relying on background fonts. Switching project/access scope or hiding the layer removes its source and symbols; pending worker results cannot reopen old details. The SVG fallback draws the complete selection with exact-coordinate grouping and does not perform spatial clustering.

Tests include 105 records beyond the legacy first page, weighted count 3 from two GPS groups, zoom expansion, maximum-zoom inspection, shared GPS, late worker cancellation and permission guards. A real headless Chromium fixture demonstrated count 3 expanding into two locations and the shared-location count 2 opening both sample households.

## Scoped summary cards

The dashboard requests `mappingSummary` from the local Mapping backend with exactly one visible area reference or selected project. Project selection takes priority; clearing it restores the catchment scope and Back to district restores the district scope. Summary values refresh on selection and Refresh map, not on zoom or cluster expansion. The response carries a CoreMIS calculation timestamp.

The four cards show distinct directly enrolled individuals, distinct enrolled households, households with usable GPS and open projects. Individual and household entities are deduplicated across selected projects. Counts use authorised ACTIVE beneficiaries and undeleted project enrolments. Completed project records remain in enrolment totals; open-project counts recognise INITIATED, PREPARATION and IN_PROGRESS only. Household and GPS counts share the existing overlay's valid-location/district filters.

Gender covers directly enrolled individual profiles (`json_ext.gender`), not all household members or household heads. Recognised male/female values are case-insensitive; Other/non-binary values are separate and unspecified numeric/other values remain Unknown. A household-based programme can have positive household totals and zero direct individual enrolments.

Cards use the complete authorised population, independently of marker pagination, the 50,000-point download cap, available geometry and the number of clusters. Backend scalar count subqueries share a single PostgreSQL statement snapshot. No person records, coordinates or raw gender lists are added to the summary payload.

Mapping project access and host project-search permission are required. Host individual/beneficiary access gates the individual/gender fields; host household/beneficiary access gates household counts. GPS counts also require GPS access, the enabled overlay and an explicit request flag. Missing permissions produce unavailable values, while authorised empty sets produce zero. Unmatched/expired micro-catchments show Not linked. Loading, errors and scope changes clear prior values; stale responses cannot restore them.

Material UI cards/grid/icons, the existing CoreMIS location filters and CoreMIS date formatting are reused. The cards show local programme data and do not synchronize or call MSR. No migration or additional permission grant is needed.

Verification covers schema capabilities, host row/field permissions, explicit catchment matches, district/project totals, cross-project deduplication, unknown genders and heads not being counted as enrolled people. Frontend tests cover project priority, scope changes, loading/errors/unmatched states and date formatting. A headless Chromium fixture displayed all four cards alongside the basemap and verified that household cluster inspection still works.

## Location and boundary footer

The footer groups data availability into Household locations and Area coordinates cards. Counts retain the existing authorised scope: household GPS is separate from imported catchment/village coordinates. Missing area coordinates do not imply missing household GPS or boundary shapes. An empty coordinate list does not show inactive pagination controls.

District and selected catchment publications appear in responsive Boundary status cards. Plain-language badges show shape availability and whether the record is linked to CoreMIS. Source-area association labels remain visible. Import warnings and retained-versus-imported version differences remain visible outside the expandable Source details. Source IDs, versions, saved-shape dates, relation and import results remain available there. CoreMIS date formatting is retained.

Map projection notes are under Map information; the complete catchment availability list is under All catchments. Pinned project maps omit a redundant one-catchment list. The layout uses existing Material UI cards, chips, progress bars and accordions, and stacks on small screens. Data queries, permissions, matching and publication lifecycle rules are unchanged.

Validation included existing map interaction checks and desktop/mobile browser previews using sample data. Source details remain keyboard-accessible and expandable, and the mobile footer has no horizontal overflow.

### System theme styling

The map frame, navigation toolbar, catchment sidebar, layer panel and summary/status cards use the host Material UI palette. Primary actions use the system primary colour and contrast text; softer surfaces use primary tints. Geometry colours and publication warning states retain their distinct meanings.
