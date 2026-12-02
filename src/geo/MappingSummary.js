import React from "react";
import { Box, Card, CardContent, Grid, Typography } from "@material-ui/core";
import PeopleOutline from "@material-ui/icons/PeopleOutline";
import HomeOutlined from "@material-ui/icons/HomeOutlined";
import RoomOutlined from "@material-ui/icons/RoomOutlined";
import WorkOutline from "@material-ui/icons/WorkOutline";
import { fade, makeStyles } from "@material-ui/core/styles";
import { useModulesManager, useTranslations } from "@openimis/fe-core";
import useGeoQuery from "./useGeoQuery";

const SUMMARY = `query MappingDashboardSummary($reference:ID,$project:UUID,$gps:Boolean!){
  mappingSummary(areaReferenceId:$reference,projectId:$project,includeGps:$gps){
    status scope scopeName projectCount openProjectCount individualCount householdCount householdsWithGps
    gender{male female other unknown} calculatedAt}}`;
const useStyles = makeStyles((theme) => ({
  card: { height: "100%", borderRadius: 10, borderTop: `4px solid ${theme.palette.primary.main}`, borderColor: theme.palette.divider, background: fade(theme.palette.primary.main, 0.06) },
  content: { display: "flex", alignItems: "flex-start", gap: 12, "&:last-child": { paddingBottom: 16 } },
  icon: { color: theme.palette.primary.main, marginTop: 5, width: 32, height: 32 },
  count: { color: theme.palette.text.primary, fontWeight: 700 },
}));
const number = (value) => Number.isInteger(value) && value >= 0 ? value.toLocaleString() : "—";

export default function MappingSummary({ areaReferenceId, projectId, projectAccess, householdAccess, refresh }) {
  const classes = useStyles();
  const manager = useModulesManager();
  const { formatDateTimeFromISO } = useTranslations("mapping", manager);
  const state = useGeoQuery(SUMMARY, { reference: projectId ? null : areaReferenceId || null,
    project: projectId || null, gps: !!householdAccess }, refresh, !projectAccess || !(projectId || areaReferenceId));
  if (!projectAccess || !(projectId || areaReferenceId)) return null;
  const result = state.data?.mappingSummary;
  const ready = result?.status === "available";
  const data = ready ? result : {};
  const missing = state.loading ? "Loading…" : result?.status === "unmatched" ? "Not linked" : state.error ? "Unavailable" : "Access required";
  const cards = [
    ["Enrolled individuals", data.individualCount, PeopleOutline, "Active individual beneficiaries"],
    ["Enrolled households", data.householdCount, HomeOutlined, "Unique enrolled households"],
    ["Households with GPS", data.householdsWithGps, RoomOutlined, "Usable stored household GPS"],
    ["Open projects", data.openProjectCount, WorkOutline, "Initiated, preparation or in progress"],
  ];
  return <Box component="section" aria-label="Mapping summary" aria-busy={state.loading} my={2}>
    <Typography variant="subtitle1">Programme summary{ready ? ` — ${data.scopeName}` : ""}</Typography>
    {state.loading && <Typography role="status" variant="body2">Loading authorised summary…</Typography>}
    {state.error && <Typography role="alert" color="error">{state.error}</Typography>}
    {result?.status === "unmatched" && <Typography role="status" variant="body2">
      Link this catchment to CoreMIS before programme totals can be calculated.
    </Typography>}
    <Grid container spacing={2} style={{ marginTop: 4 }}>
      {cards.map(([label, value, Icon, detail]) => <Grid item xs={12} sm={6} lg={3} key={label}>
        <Card variant="outlined" className={classes.card} component="article" aria-label={label}>
          <CardContent className={classes.content}>
            <Icon className={classes.icon} aria-hidden="true" />
            <Box>
              <Typography variant="body2">{label}</Typography>
              <Typography variant="h4" className={classes.count} data-summary-value>{number(value)}</Typography>
              <Typography variant="caption">{value == null ? missing : detail}</Typography>
            </Box>
          </CardContent>
        </Card>
      </Grid>)}
    </Grid>
    {ready && <Box mt={1}>
      <Typography variant="body2">Gender of directly enrolled individuals: {data.gender
        ? `Male ${number(data.gender.male)} · Female ${number(data.gender.female)} · Other ${number(data.gender.other)} · Unknown ${number(data.gender.unknown)}`
        : "Access required"}.</Typography>
      <Typography variant="caption">Household members and household-head gender are not inferred. Totals cover the complete authorised selection, including enrolments in completed projects.
        {data.projectCount != null && ` Projects in scope: ${number(data.projectCount)}.`}
        {data.calculatedAt && ` Calculated from CoreMIS: ${formatDateTimeFromISO(data.calculatedAt)}.`}</Typography>
    </Box>}
  </Box>;
}
