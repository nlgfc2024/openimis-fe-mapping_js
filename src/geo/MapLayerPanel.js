import React from "react";
import { Box, Button, Checkbox, Divider, FormControlLabel, Paper, Typography } from "@material-ui/core";
import ExpandLess from "@material-ui/icons/ExpandLess";
import ExpandMore from "@material-ui/icons/ExpandMore";
import { fade, makeStyles } from "@material-ui/core/styles";

const useStyles = makeStyles((theme) => ({
  panel: { borderRadius: 10, overflow: "hidden", position: "absolute", top: 12, left: 12, zIndex: 2, width: 236, maxWidth: "calc(100% - 76px)",
    maxHeight: "calc(100% - 64px)", display: "flex", flexDirection: "column", background: theme.palette.background.paper,
    [theme.breakpoints.down("xs")]: { top: 8, left: 8, width: 212 } },
  heading: { background: theme.palette.primary.main, color: theme.palette.primary.contrastText, "&:hover": { background: theme.palette.primary.dark }, justifyContent: "space-between", padding: "8px 12px", textTransform: "none", flexShrink: 0 },
  content: { padding: "8px 12px 12px", overflowY: "auto", "& .MuiFormControlLabel-root": { display: "flex", marginRight: 0 },
    "& .MuiFormControlLabel-label": { fontSize: 13, overflowWrap: "anywhere" } },
  boundaryList: { maxHeight: 145, overflowY: "auto", marginTop: 8 },
  legendRow: { display: "flex", alignItems: "center", gap: 8, marginTop: 8, fontSize: 12, lineHeight: 1.4 },
  swatch: { width: 15, height: 12, border: "2px solid", borderRadius: 2, flexShrink: 0 },
  marker: { width: 12, height: 12, borderRadius: "50%", background: "#008577", flexShrink: 0 },
}));

export default function MapLayerPanel({ open, onToggle, layers, selectedLayerId, hidden, onToggleLayer,
  boundaries, onBoundaries, labels, onLabels, labelsAvailable, points, onPoints, households, onHouseholds,
  hasHouseholds, projectControl, compactLegend }) {
  const classes = useStyles();
  const selected = layers.find((layer) => layer.id === selectedLayerId);
  return <Paper component="aside" className={classes.panel} elevation={3} aria-label="Map layers and legend">
    <Button fullWidth className={classes.heading} onClick={onToggle} aria-expanded={open}
      endIcon={open ? <ExpandLess /> : <ExpandMore />}>Layers and legend</Button>
    {open && <Box className={classes.content}>
      <FormControlLabel control={<Checkbox color="primary" size="small" checked={boundaries} onChange={onBoundaries} />} label="Boundaries" />
      <FormControlLabel control={<Checkbox color="primary" size="small" checked={labels} onChange={onLabels}
        disabled={!boundaries || !labelsAvailable} />} label="Catchment names" />
      <FormControlLabel control={<Checkbox color="primary" size="small" checked={points} onChange={onPoints} />} label="Geographic points" />
      {hasHouseholds && <FormControlLabel control={<Checkbox color="primary" size="small" checked={households} onChange={onHouseholds} />} label="Enrolled households" />}
      {projectControl}
      {labelsAvailable === false && <Typography variant="caption">Name labels need background fonts. Names remain available in the catchment list and publication popups.</Typography>}
      <Divider />
      <Typography variant="subtitle2" style={{ marginTop: 8 }}>Legend</Typography>
      <Box className={classes.legendRow}><span className={classes.swatch} style={{ borderColor: "#1565c0" }} />District outline</Box>
      <Box className={classes.legendRow}><span className={classes.swatch} style={{ borderColor: selected?.color || "#008577" }} />
        {selected ? `${selected.name} (selected)` : "Catchment colours match the list"}</Box>
      <Box className={classes.legendRow}><span className={classes.marker} style={{ background: "#6a1b9a" }} />Geographic reference point</Box>
      {hasHouseholds && <>
        <Box className={classes.legendRow}><span className={classes.marker} />Household GPS</Box>
        <Typography variant="caption">Dark green circles group nearby households. Select to zoom in. Teal counts identify households sharing exact GPS. Counts cover the complete authorised project selection.</Typography>
      </>}
      <details open={!compactLegend} style={{ marginTop: 10 }}>
        <summary>Individual boundaries ({layers.length})</summary>
        <Box className={classes.boundaryList}>
          {layers.map((layer) => <FormControlLabel key={layer.id}
            control={<Checkbox color="primary" size="small" checked={!hidden[layer.id]} disabled={!boundaries} onChange={() => onToggleLayer(layer.id)} />}
            label={<span style={{ color: layer.color }}>{layer.name}</span>} />)}
        </Box>
      </details>
    </Box>}
  </Paper>;
}
