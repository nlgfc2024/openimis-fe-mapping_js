import React from "react";
import { Accordion, AccordionDetails, AccordionSummary, Typography } from "@material-ui/core";
import ExpandMore from "@material-ui/icons/ExpandMore";

export default function MapInformation({ plain = false, limitedLatitude = false }) {
  return <Accordion elevation={0} style={{ background: "transparent", borderBottom: "1px solid #e3ebed" }}>
    <AccordionSummary expandIcon={<ExpandMore />} aria-label="Map information" style={{ minHeight: 36, padding: "0 4px" }}>
      <Typography variant="body2" color="textSecondary">Map information</Typography>
    </AccordionSummary>
    <AccordionDetails style={{ padding: "0 4px 12px" }}>
      <Typography variant="caption" color="textSecondary">
        North up · WGS84 coordinates · Mercator display{plain ? " · Plain background" : ""}.
        {" "}Published shapes are shown without clipping them to the district outline. Household locations use the complete authorised project selection.
        {limitedLatitude && " Coordinates beyond 85° latitude are displayed at the map limit; their original values remain in the details."}
      </Typography>
    </AccordionDetails>
  </Accordion>;
}
