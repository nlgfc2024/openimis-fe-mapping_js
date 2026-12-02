import React from "react";
import { Box, Chip, IconButton, LinearProgress, Paper, Tooltip, Typography } from "@material-ui/core";
import HomeOutlined from "@material-ui/icons/HomeOutlined";
import PlaceOutlined from "@material-ui/icons/PlaceOutlined";
import InfoOutlined from "@material-ui/icons/InfoOutlined";
import { fade, makeStyles } from "@material-ui/core/styles";

const useStyles = makeStyles((theme) => ({
  card: { background: fade(theme.palette.primary.main, 0.035), height: "100%", padding: 16, borderColor: theme.palette.divider, borderRadius: 8, boxSizing: "border-box" },
  header: { display: "flex", alignItems: "center", gap: 10, marginBottom: 12 },
  icon: { padding: 8, borderRadius: 8, background: fade(theme.palette.primary.main, 0.12), color: theme.palette.primary.main, display: "flex" },
  title: { flex: 1, minWidth: 0 },
  count: { fontWeight: 600, color: theme.palette.text.primary, marginBottom: 6 },
  ready: { background: "#e5f3ec", color: "#256046", fontWeight: 600 },
  neutral: { background: "#edf1f3", color: "#4e626b" },
  attention: { background: "#fff3df", color: "#8a5b13" },
  progress: { height: 5, borderRadius: 3, marginTop: 12, background: fade(theme.palette.primary.main, 0.12), "& .MuiLinearProgress-bar": { background: theme.palette.primary.main } },
}));

export default function LocationStatusCard({ kind, count, total, scope, loading, error, restricted = false, children }) {
  const classes = useStyles();
  const household = kind === "household";
  const title = household ? "Household locations" : "Area coordinates";
  const hasCounts = !loading && !error && !restricted && Number.isInteger(count) && Number.isInteger(total);
  const status = loading ? "Loading…" : error ? "Could not load" : restricted ? "Access required" : !hasCounts ? "Not available"
    : total === 0 ? household ? "No households" : "No area records" : count === 0 ? household ? "GPS needed" : "No coordinates"
      : count === total ? household ? "All have GPS" : "All have coordinates" : "Some missing";
  const tone = hasCounts && count > 0 && count === total ? classes.ready : hasCounts && total > 0 ? classes.attention : classes.neutral;
  const Icon = household ? HomeOutlined : PlaceOutlined;
  return <Paper component="section" variant="outlined" className={classes.card} aria-label={title} aria-busy={!!loading}>
    <Box className={classes.header}>
      <span className={classes.icon}><Icon aria-hidden="true" /></span>
      <Box className={classes.title}>
        <Typography variant="subtitle1" component="h3">{title}</Typography>
        <Typography variant="caption" color="textSecondary">{scope}</Typography>
      </Box>
      <Tooltip title={household
        ? "GPS belongs to the household. Shared coordinates open a household list. A marker does not confirm catchment membership or an individual's position."
        : "These are coordinates for imported area records. Catchment coverage uses verified memberships, not marker positions or polygon containment."}>
        <IconButton size="small" aria-label={`About ${title.toLowerCase()}`}><InfoOutlined fontSize="small" /></IconButton>
      </Tooltip>
    </Box>
    <Chip size="small" label={status} className={tone} />
    {loading && <Typography variant="body2" role="status" style={{ marginTop: 10 }}>Loading locations…</Typography>}
    {error && <Typography variant="body2" color="error" role="alert" style={{ marginTop: 10 }}>{error}</Typography>}
    {restricted && <Typography variant="body2" style={{ marginTop: 10 }}>Household locations are not available for your account. Ask your administrator to enable access.</Typography>}
    {hasCounts && <Box mt={1.5}>
      <Typography variant="body1" className={classes.count}>
        {count.toLocaleString()} of {total.toLocaleString()} {household ? "households have GPS" : "area records have coordinates"}
      </Typography>
      <Typography variant="body2" color="textSecondary">
        {household ? total === 0 ? "No enrolled households in this selection."
          : count === 0 ? "No usable household GPS is available for this selection."
            : "Select a household marker to view its details. Shared locations open a list."
          : count === 0 ? "No usable coordinates yet. Boundaries and household locations can still be shown."
            : "Area coordinates are separate from household GPS and boundary shapes."}
      </Typography>
      {total > 0 && <LinearProgress variant="determinate" className={classes.progress}
        value={Math.max(0, Math.min(100, count / total * 100))} aria-label={`${title} availability`} />}
    </Box>}
    {children}
  </Paper>;
}
