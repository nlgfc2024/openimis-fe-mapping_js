import React from "react";
import { Accordion, AccordionDetails, AccordionSummary, Box, Chip, Paper, Tooltip, Typography } from "@material-ui/core";
import ExpandMore from "@material-ui/icons/ExpandMore";
import MapOutlined from "@material-ui/icons/MapOutlined";
import { fade, makeStyles } from "@material-ui/core/styles";
import { useModulesManager, useTranslations } from "@openimis/fe-core";
import { publicationState, usablePoint } from "./publication";

const LABELS = {
  "Accepted boundary available": "Shape available", "Last accepted boundary retained": "Previous version shown",
  "No accepted boundary": "No shape available", "Publication status unknown": "Status unknown",
  "Boundary import needs attention": "Update needs attention", "Stored boundary cannot be displayed": "Cannot display shape",
  "Import age exceeds configured threshold": "Check import date",
};
const useStyles = makeStyles((theme) => ({
  card: { background: fade(theme.palette.primary.main, 0.035), padding: 16, borderRadius: 8, borderColor: theme.palette.divider, height: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column" },
  header: { display: "flex", alignItems: "flex-start", gap: 10 },
  icon: { color: theme.palette.primary.main, marginTop: 3 },
  name: { fontWeight: 600, color: theme.palette.text.primary, overflowWrap: "anywhere" },
  badges: { display: "flex", flexWrap: "wrap", gap: 6, marginTop: 12, marginBottom: 10 },
  ready: { background: "#e5f3ec", color: "#256046" },
  neutral: { background: "#edf1f3", color: "#4e626b" },
  attention: { background: "#fff3df", color: "#8a5b13" },
  warning: { borderLeft: "3px solid #cc941e", background: "#fffaef", padding: "8px 10px", marginBottom: 10 },
  details: { background: "transparent", boxShadow: "none", marginTop: "auto", "&:before": { display: "none" },
    "&.Mui-expanded": { margin: "10px 0 0" } },
  summary: { minHeight: 36, padding: 0, "&.Mui-expanded": { minHeight: 36 }, "& .MuiAccordionSummary-content": { margin: "6px 0" } },
  list: { display: "grid", gridTemplateColumns: "minmax(90px, 130px) minmax(0, 1fr)", gap: "8px 12px", margin: 0, width: "100%",
    "& dt": { color: "#60757c", fontSize: 12 }, "& dd": { margin: 0, fontSize: 13, overflowWrap: "anywhere" } },
}));
const words = (value) => value ? String(value).replace(/_/g, " ") : "Not recorded";

export default function PublicationStatus({ reference, result, loading, error }) {
  const classes = useStyles();
  const manager = useModulesManager();
  const { formatDateTimeFromISO } = useTranslations("mapping", manager);
  const state = publicationState(result, manager.getConf("fe-mapping", "staleAfterDays", null));
  const available = result?.status === "available";
  const association = (result?.relation || reference.geometryRelation) === "source_area_association";
  const relation = result?.relation || reference.geometryRelation;
  const type = association ? "Source-area association" : relation === "boundary"
    ? reference.kind === "district" ? "District boundary" : "Catchment boundary" : "Published area";
  const label = loading ? "Loading…" : error ? "Could not load" : LABELS[state.label] || state.label;
  const date = (value) => value ? <Tooltip title={value}><time dateTime={value}>{formatDateTimeFromISO(value)}</time></Tooltip> : "Not recorded";
  const fields = [
    ["Imported version", result?.observedRevision ?? reference.revision ?? "Not recorded"],
    ["Shown version", available ? result.revision ?? "Not recorded" : "None"],
    ["Map relation", words(relation)], ["Shape source", result?.source || "Not recorded"],
    ["Shape saved", available ? date(result.acceptedAt) : "Not recorded"],
    ["Source system", reference.sourceInstance || "Not recorded"],
    ["Source record ID", reference.externalId ?? "Not recorded"],
    ["Last import result", words(result?.refreshStatus)],
  ];
  return <Paper component="article" variant="outlined" className={classes.card} aria-label={`Boundary status: ${reference.name}`}>
    <Box className={classes.header}>
      <MapOutlined className={classes.icon} aria-hidden="true" />
      <Box>
        <Typography variant="subtitle1" component="h3" className={classes.name}>{reference.name}</Typography>
        <Typography variant="caption" color="textSecondary">{reference.kind === "district" ? "District" : "Micro-catchment"} · Code {reference.code}</Typography>
      </Box>
    </Box>
    <Box className={classes.badges}>
      <Chip size="small" label={label} className={state.warning || error ? classes.attention : available && !loading ? classes.ready : classes.neutral} />
      <Tooltip title={reference.matched ? "Linked to the existing CoreMIS location record. This does not verify village membership." : "A CoreMIS location record has not been linked yet."}>
        <Chip size="small" variant="outlined" label={reference.matched ? "Linked to CoreMIS" : "Not linked"} />
      </Tooltip>
    </Box>
    <Tooltip title={association ? "This published source area is associated with the catchment. It is not confirmed as the catchment boundary." : type}>
      <Typography variant="body2" style={{ fontWeight: 500 }}>{type}</Typography>
    </Tooltip>
    {association && <Typography variant="caption" color="textSecondary">Source area linked to this catchment.</Typography>}
    {error && <Typography color="error" role="alert" variant="body2">{error}</Typography>}
    {!loading && !error && state.detail && <Box className={classes.warning}>
      <Typography variant="body2" role="status">{state.label === "Last accepted boundary retained"
        ? "The latest update has not replaced this shape. The last saved version is still shown." : state.detail}</Typography>
      {available && state.label === "Last accepted boundary retained" && <Typography variant="caption">
        Shown version {result.revision} · Imported version {result.observedRevision ?? reference.revision ?? "Not recorded"}
      </Typography>}
    </Box>}
    <Typography variant="body2" color="textSecondary" style={{ marginTop: 8 }}>Last imported: {date(result?.importedAt || reference.syncedAt)}</Typography>
    {!loading && !available && usablePoint(reference) && <Typography variant="caption" color="textSecondary">Area coordinates are available without a boundary shape.</Typography>}
    <Accordion className={classes.details}>
      <AccordionSummary expandIcon={<ExpandMore />} className={classes.summary} aria-label={`Source details for ${reference.name}`}>
        <Typography variant="body2" color="primary">Source details</Typography>
      </AccordionSummary>
      <AccordionDetails style={{ padding: "8px 0 0" }}>
        <dl className={classes.list}>{fields.map(([key, value]) => <React.Fragment key={key}><dt>{key}</dt><dd>{value}</dd></React.Fragment>)}</dl>
      </AccordionDetails>
    </Accordion>
  </Paper>;
}
