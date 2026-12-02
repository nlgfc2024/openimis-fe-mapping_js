import React, { useState } from "react";
import { Box, Button, MenuItem, Paper, TextField, Typography, TablePagination, Checkbox, FormControlLabel, Grid, Accordion, AccordionSummary, AccordionDetails, Chip } from "@material-ui/core";
import ExpandMore from "@material-ui/icons/ExpandMore";
import LocationStatusCard from "./LocationStatusCard";
import useGeoQuery from "./useGeoQuery";
import useGeoCollection from "./useGeoCollection";
import useBoundaryLayers from "./useBoundaryLayers";
import { catchmentColor } from "./geoCollections";
import MappingSummary from "./MappingSummary";
import CatchmentPanel from "./CatchmentPanel";
import { makeStyles } from "@material-ui/core/styles";
import BoundaryMap from "./BoundaryMap";
import PublicationStatus from "./PublicationStatus";
import { Autocomplete, PublishedComponent, useModulesManager } from "@openimis/fe-core";
import { useSelector } from "react-redux";
import { hasCapability, mappingConfiguration } from "../configuration";

const FIELDS = `id sourceInstance externalId districtUuid name code kind matched microCatchmentUuid
  boundaryStatus revision geometryRelation geometrySource syncedAt refreshStatus geometryRevision geometryUpdatedAt latitude longitude pointStatus`;
const OPTIONS = `query GeoOptions($kind:String,$micro:String,$offset:Int!,$districtUuid:String){
  mappingAreas(kind:$kind,microCatchmentUuid:$micro,districtUuid:$districtUuid,offset:$offset,limit:100){totalCount items{${FIELDS}}}}`;
const SCOPE = `query GeoScope($source:String!,$district:String!,$offset:Int!,$limit:Int!,$micro:String){
  district:mappingAreas(sourceInstance:$source,kind:"district",districtUuid:$district,limit:1){items{${FIELDS}}}
  catchments:mappingAreas(sourceInstance:$source,kind:"micro_catchment",microCatchmentUuid:$micro,districtUuid:$district,offset:$offset,limit:$limit){totalCount items{${FIELDS}}}}`;
const POINTS = `query GeographicPoints($id:ID!,$offset:Int!,$limit:Int!){
  mappingPoints(areaReferenceId:$id,offset:$offset,limit:$limit){totalCount scopedCount items{${FIELDS}}}}`;
const HOUSEHOLDS = `query ProjectHouseholdPoints($id:UUID!){
  mappingProjectHouseholdLocations(projectId:$id){totalCount scopedCount
    items{id code name kind sourceInstance latitude longitude accuracy elevation syncedAt pointStatus}}}`;
const EMPTY = [];
const OVERVIEW = { id: "", name: "All catchments — district overview" };
const useOverviewStyles = makeStyles((theme) => ({
  mapLayout: { display: "flex", alignItems: "flex-start", gap: 16, marginTop: 12,
    [theme.breakpoints.down("sm")]: { flexDirection: "column" } },
  catchmentPanel: { width: 260, flexShrink: 0, [theme.breakpoints.down("sm")]: { width: "100%" } },
  mapArea: { flex: 1, minWidth: 0, width: "100%" },
}));

function BoundaryPublication({ reference, record = {} }) {
  return <PublicationStatus reference={reference} result={record.result} loading={record.loading !== false} error={record.error} />;
}

const PROJECTS = `query CatchmentProjects($id:ID!,$offset:Int!,$limit:Int!){
  mappingCatchmentProjects(referenceId:$id,offset:$offset,limit:$limit){totalCount items{id code name status}}}`;

function ProjectHouseholds({ projectId, refresh, householdAccess, children }) {
  const householdState = useGeoQuery(HOUSEHOLDS, { id: projectId || "" }, refresh, !projectId || !householdAccess);
  const householdData = householdState.data?.mappingProjectHouseholdLocations;
  const complete = householdData && Array.isArray(householdData.items) && householdData.items.length === householdData.totalCount;
  const householdPoints = complete ? householdData.items : EMPTY;
  const householdPanel = projectId ? <LocationStatusCard kind="household" scope="Enrolled households in this project"
    count={complete ? householdData.totalCount : undefined} total={complete ? householdData.scopedCount : undefined}
    loading={householdState.loading} restricted={!householdAccess}
    error={householdState.error || (householdData && !complete ? "The complete household selection could not be loaded. Refresh the map to try again." : null)} /> : null;
  return children(householdPoints, householdPanel);
}

function DistrictView({ district, microUuid, refresh, projectId, projectAccess, householdAccess }) {
  const classes = useOverviewStyles();
  const [selected, setSelected] = useState("");
  const [focusRevision, setFocusRevision] = useState(0);
  const [pointPage, setPointPage] = useState(0);
  const [pointPageSize, setPointPageSize] = useState(50);
  const [showProjects, setShowProjects] = useState(true);
  const [selectedProject, setSelectedProject] = useState(null);
  const state = useGeoCollection(SCOPE, { source: district.sourceInstance, district: district.districtUuid,
    micro: microUuid || null }, "catchments", refresh);
  const refs = state.data?.catchments?.items?.filter((r) => r.kind === "micro_catchment" && (!microUuid || r.microCatchmentUuid === microUuid)) || EMPTY;
  const micro = microUuid ? refs.find((r) => r.microCatchmentUuid === microUuid) : refs.find((r) => r.id === selected);
  const districtRef = state.data?.district?.items?.[0];
  const references = [districtRef, ...refs].filter(Boolean);
  const records = useBoundaryLayers(references, refresh);
  const layers = references.flatMap((r) => {
    const result = records[r.id]?.result;
    if (result?.status !== "available") return [];
    return [{ id: r.id, color: r.kind === "district" ? "#1565c0" : catchmentColor(refs.indexOf(r)),
      name: `${r.name} (${result.relation === "source_area_association" ? "source-area association" : result.relation || "unspecified relation"})`,
      selectable: r.kind === "micro_catchment", geojson: result.geojson, reference: r, publication: result }];
  });
  const chooseCatchment = (id) => { setSelected(id); setFocusRevision((value) => value + 1); setSelectedProject(null); setPointPage(0); };
  const pointArea = micro || districtRef;
  const pointState = useGeoQuery(POINTS, { id: pointArea?.id || "", offset: pointPage * pointPageSize, limit: pointPageSize },
    refresh, state.loading || !!state.error || !pointArea);
  const pointData = pointState.data?.mappingPoints;
  const lastPointPage = Math.max(0, Math.ceil((pointData?.totalCount || 0) / pointPageSize) - 1);
  React.useEffect(() => { if (pointData && pointPage > lastPointPage) setPointPage(0); }, [pointData, pointPage, lastPointPage]);
  const projectState = useGeoCollection(PROJECTS, { id: micro?.id || "" }, "mappingCatchmentProjects", refresh,
    !micro || !micro.matched || !projectAccess || !showProjects || !!projectId);
  const projects = projectState.data?.mappingCatchmentProjects?.items || EMPTY;
  const project = projects.find((r) => r.id === selectedProject) || (selectedProject === null && projects.length === 1 ? projects[0] : null);
  const effectiveProjectId = projectId || project?.id || null;
  const focus = records[micro?.id]?.result?.status === "available" ? micro?.id : null;
  const statusLabel = (r) => {
    const record = records[r.id];
    if (record?.error) return "Read failed";
    if (record?.loading !== false) return "Loading publication";
    return record.result?.status === "available" ? "Available" : "Unavailable";
  };
  const relationLabel = (r) => {
    const result = records[r.id]?.result;
    const relation = result ? result.relation : r.geometryRelation;
    return relation === "source_area_association" ? "Source-area association" : relation === "boundary" ? "Boundary" : relation || "Area type not specified";
  };
  const shapeStatusLabel = (r) => ({ Available: "Shape available", Unavailable: "No shape", "Read failed": "Could not load", "Loading publication": "Loading…" }[statusLabel(r)] || statusLabel(r));
  return <Box>
    {state.loading && <Typography role="status">Loading all authorised catchments…</Typography>}
    {state.error && <Typography color="error" role="alert">{state.error}</Typography>}
    {!microUuid && <Box my={2}>
      <Autocomplete label="Micro-catchment" value={micro || OVERVIEW} options={[OVERVIEW, ...refs]}
        getOptionLabel={(r) => r.id ? `${r.code} ${r.name} · ${statusLabel(r)}${r.matched ? "" : " (unmatched)"}` : r.name}
        getOptionSelected={(option, value) => option.id === value?.id}
        onInputChange={() => {}} onChange={(value) => chooseCatchment(value?.id || "")} />
    </Box>}
    {micro && !microUuid && <Button onClick={() => chooseCatchment("")}>Back to district</Button>}
    {micro && <Typography variant="subtitle1">Selected catchment: {micro.name} — {micro.code}</Typography>}
    {micro && !focus && records[micro.id]?.loading === false && <Typography variant="body2">
      No accepted geometry can be displayed for this catchment. Its publication remains listed; the available district layers provide context.
    </Typography>}
    {!state.loading && refs.length > 0 && <Typography variant="body2">
      {refs.length} authorised catchments listed · {refs.filter((r) => records[r.id]?.result?.status === "available").length} with available geometry.
      {!micro && " Select a catchment on the map or from the list to zoom to it."}
      {micro && focus && " Fitted to the selected geometry; Fit all layers restores the full visible extent."}
    </Typography>}
    {!projectId && showProjects && projectAccess && micro && <Box my={1}>
      {projectState.loading && <Typography role="status">Loading authorised catchment projects…</Typography>}
      {projectState.error && <Typography role="alert" color="error">{projectState.error}</Typography>}
      {!micro.matched && <Typography>This catchment has no CoreMIS match for project exploration.</Typography>}
      {projects.length > 0 && <TextField select fullWidth label="Project in selected catchment" value={project?.id || ""}
        variant="outlined" margin="normal" InputLabelProps={{ shrink: true }}
        SelectProps={{ native: true }} inputProps={{ "aria-label": "Project in selected catchment" }}
        onChange={(event) => setSelectedProject(event.target.value)}>
        <option value="">Select a project for enrolled household locations</option>
        {projects.map((r) => <option key={r.id} value={r.id}>{r.name} · {r.status}</option>)}
      </TextField>}
      {micro.matched && !projectState.loading && !projectState.error && !projects.length &&
        <Typography>No authorised linked projects are available for this catchment.</Typography>}
    </Box>}
    <MappingSummary areaReferenceId={pointArea?.id} projectId={effectiveProjectId} projectAccess={projectAccess}
      householdAccess={householdAccess} refresh={refresh} />
    <ProjectHouseholds projectId={effectiveProjectId} refresh={refresh} householdAccess={householdAccess}>
      {(householdPoints, householdPanel) => <>
        <Box className={classes.mapLayout}>
          {!microUuid && <Box className={classes.catchmentPanel}>
            <CatchmentPanel references={refs} records={records} district={districtRef} selectedId={micro?.id} onSelect={chooseCatchment} />
          </Box>}
          <Box className={classes.mapArea}>
            <BoundaryMap layers={layers}
              compactLegend focusLayerId={focus} focusRequest={focusRevision} selectedLayerId={micro?.id} onSelectLayer={microUuid ? undefined : chooseCatchment}
              projectControl={!projectId && projectAccess ? <FormControlLabel control={<Checkbox checked={showProjects}
                onChange={() => { setShowProjects((value) => !value); setSelectedProject(null); }} />} label="Explore catchment projects" /> : null}
              points={pointState.data?.mappingPoints?.items || EMPTY} householdPoints={householdPoints} />
          </Box>
        </Box>
        <Grid container spacing={2} style={{ marginTop: 8 }}>
          {householdPanel && <Grid item xs={12} md={pointArea ? 6 : 12}>{householdPanel}</Grid>}
          {pointArea && <Grid item xs={12} md={householdPanel ? 6 : 12}>
            <LocationStatusCard kind="area" scope={micro ? "Catchment and verified village records" : "Imported location records in this district"}
              count={pointData?.totalCount} total={pointData?.scopedCount} loading={pointState.loading} error={pointState.error}>
              {pointData?.totalCount > 25 && <TablePagination component="div" count={pointData.totalCount}
                page={Math.min(pointPage, lastPointPage)} rowsPerPage={pointPageSize} rowsPerPageOptions={[25, 50, 100]}
                labelRowsPerPage="Locations per page" onPageChange={(_, page) => setPointPage(page)}
                onRowsPerPageChange={(event) => { setPointPageSize(Number(event.target.value)); setPointPage(0); }} />}
            </LocationStatusCard>
          </Grid>}
        </Grid>
      </>}
    </ProjectHouseholds>
    {(districtRef || micro) && <Box mt={3} mb={1.5}>
      <Typography variant="h6" component="h2">Boundary status</Typography>
      <Typography variant="body2" color="textSecondary">Published shapes for the district{micro ? " and selected catchment" : ""}.</Typography>
    </Box>}
    <Grid container spacing={2}>
      {districtRef && <Grid item xs={12} md={micro ? 6 : 12}><BoundaryPublication reference={districtRef} record={records[districtRef.id]} /></Grid>}
      {micro && <Grid item xs={12} md={districtRef ? 6 : 12}><BoundaryPublication reference={micro} record={records[micro.id]} /></Grid>}
    </Grid>
    {!microUuid && refs.length > 1 && <Accordion elevation={0} style={{ marginTop: 16, border: "1px solid #dce7e7", borderRadius: 8 }}>
      <AccordionSummary expandIcon={<ExpandMore />}>
        <Box display="flex" alignItems="center" flexWrap="wrap" style={{ gap: 10 }}>
          <Typography variant="subtitle1">All catchments</Typography><Chip size="small" variant="outlined" label={`${refs.length} total`} />
          <Typography variant="caption" color="textSecondary">View shape availability or select another catchment</Typography>
        </Box>
      </AccordionSummary>
      <AccordionDetails style={{ display: "block", maxHeight: 320, overflowY: "auto" }}>
        {refs.map((r) => <Box key={r.id} display="flex" alignItems="center" justifyContent="space-between"
          style={{ gap: 12, padding: "8px 0", borderBottom: "1px solid #edf1f2" }}>
          <Box style={{ minWidth: 0 }}><Button onClick={() => chooseCatchment(r.id)} style={{ textTransform: "none", textAlign: "left", overflowWrap: "anywhere" }}>{r.name} · {r.code}</Button>
            <Typography variant="caption" color="textSecondary" component="div" style={{ marginLeft: 8 }}>{relationLabel(r)}</Typography></Box>
          <Chip size="small" label={shapeStatusLabel(r)} variant="outlined" />
        </Box>)}
      </AccordionDetails>
    </Accordion>}
    {!state.loading && !state.error && !refs.length && <Typography>No authorised micro-catchment references are available for this selection.</Typography>}
  </Box>;
}

function MappingContent({ microCatchmentUuid, projectId, projectAccess, householdAccess }) {
  const [refresh, setRefresh] = useState(0);
  const [offset, setOffset] = useState(0);
  const [selected, setSelected] = useState("");
  const [localDistrict, setLocalDistrict] = useState(null);
  const refreshPublications = React.useCallback(() => setRefresh((value) => value + 1), []);
  const state = useGeoQuery(OPTIONS, { kind: microCatchmentUuid ? null : "district", micro: microCatchmentUuid || null,
    districtUuid: microCatchmentUuid ? null : localDistrict?.uuid || null, offset }, refresh, !microCatchmentUuid && !localDistrict);
  const options = state.data?.mappingAreas?.items || [];
  const district = options.find((r) => r.id === selected) || (options.length === 1 ? options[0] : null);
  return <Paper style={{ padding: 20 }}>
    <Box display="flex" justifyContent="space-between"><Typography variant="h5">Mapping dashboard</Typography>
      <Button onClick={refreshPublications}>Refresh map</Button></Box>
    {!microCatchmentUuid && <PublishedComponent pubRef="location.MwDistrictPicker" value={localDistrict} label="District"
      onChange={(value) => { setLocalDistrict(value); setSelected(""); setOffset(0); }} />}
    {state.loading && <Typography>Loading permitted locations…</Typography>}
    {state.error && <Typography color="error" role="alert">{state.error}</Typography>}
    {options.length > 1 && <TextField select fullWidth label="Source match" value={district?.id || ""} onChange={(e) => setSelected(e.target.value)}>
      <MenuItem value="">Select a source match</MenuItem>
      {options.map((r) => <MenuItem key={r.id} value={r.id}>{r.name} — {r.code} ({r.sourceInstance})</MenuItem>)}
    </TextField>}
    {!microCatchmentUuid && <Box>
      <Button disabled={!offset} onClick={() => { setSelected(""); setOffset(Math.max(0, offset - 100)); }}>Previous districts</Button>
      <Button disabled={offset + 100 >= (state.data?.mappingAreas?.totalCount || 0)} onClick={() => { setSelected(""); setOffset(offset + 100); }}>Next districts</Button>
    </Box>}
    {!microCatchmentUuid && !localDistrict && <Typography>Select a district to display its geographic information.</Typography>}
    {(microCatchmentUuid || localDistrict) && !state.loading && !state.error && !options.length && <Typography>No geographic information is available for this selection within your access scope.</Typography>}
    {district ? <DistrictView key={`${district.id}:${projectId || ""}:${refresh}`} district={district}
      microUuid={microCatchmentUuid} refresh={refresh} projectId={projectId} projectAccess={projectAccess} householdAccess={householdAccess} />
      : !state.loading && <ProjectHouseholds key={`${projectId || ""}:${refresh}`} projectId={projectId} refresh={refresh} householdAccess={householdAccess}>
        {(householdPoints, householdPanel) => <><MappingSummary projectId={projectId} projectAccess={projectAccess} householdAccess={householdAccess} refresh={refresh} />
          {projectId && householdAccess && <BoundaryMap householdPoints={householdPoints} />}{householdPanel}</>}
      </ProjectHouseholds>}

  </Paper>;
}

export default function MappingMap(props) {
  const manager = useModulesManager();
  const config = mappingConfiguration(manager);
  const rights = useSelector((state) => state.core?.user?.i_user?.rights || state.core?.user?.rights || []);
  const identity = useSelector((state) => state.core?.user?.id);
  if (!config.enabled || !hasCapability(rights, config.viewRights)) {
    return <Typography role="alert">Mapping is not enabled or you do not have access.</Typography>;
  }
  if (props.projectId && !hasCapability(rights, config.projectRights)) {
    return <Typography role="alert">You do not have project mapping access.</Typography>;
  }
  const householdAccess = config.projectOverlayEnabled && hasCapability(rights, config.projectRights) && hasCapability(rights, config.gpsRights);
  return <MappingContent key={JSON.stringify([identity, rights, config.gpsRights, config.projectOverlayEnabled])}
    {...props} projectAccess={hasCapability(rights, config.projectRights)} householdAccess={householdAccess} />;
}
