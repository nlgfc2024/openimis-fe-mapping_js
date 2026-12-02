import React from "react";
import { Box, Button } from "@material-ui/core";
import { makeStyles } from "@material-ui/core/styles";
import Add from "@material-ui/icons/Add";
import Remove from "@material-ui/icons/Remove";
import SettingsOverscan from "@material-ui/icons/SettingsOverscan";

const useStyles = makeStyles((theme) => ({
  toolbar: { display: "flex", flexWrap: "wrap", gap: 8, padding: 10, marginBottom: 10,
    borderRadius: 10, background: theme.palette.background.default, border: `1px solid ${theme.palette.divider}` },
  button: { borderRadius: 6, textTransform: "none", fontWeight: 600 },
}));
export default function MapToolbar({ onZoomIn, onZoomOut, onFit, onFitAll }) {
  const classes = useStyles();
  return <Box className={classes.toolbar} role="toolbar" aria-label="Map navigation">
    <Button variant="contained" color="primary" disableElevation className={classes.button} startIcon={<Add />} onClick={onZoomIn}>Zoom in</Button>
    <Button variant="contained" color="primary" disableElevation className={classes.button} startIcon={<Remove />} onClick={onZoomOut}>Zoom out</Button>
    <Button variant="contained" color="primary" disableElevation className={classes.button} startIcon={<SettingsOverscan />} onClick={onFit}>Fit map</Button>
    {onFitAll && <Button variant="outlined" color="primary" className={classes.button} onClick={onFitAll}>Fit all layers</Button>}
  </Box>;
}
