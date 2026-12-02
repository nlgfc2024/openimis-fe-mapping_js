import React, { useState } from "react";
import { Box, Typography } from "@material-ui/core";
import { useModulesManager } from "@openimis/fe-core";
import StaticBoundaryMap from "./StaticBoundaryMap";
import InteractiveMap from "./InteractiveMap";

export default function BoundaryMap(props) {
  const manager = useModulesManager();
  const enabled = manager.getConf("fe-mapping", "interactiveMapEnabled", true) === true;
  const styleUrl = manager.getConf("fe-mapping", "basemapStyleUrl", "https://tiles.openfreemap.org/styles/liberty");
  const [failed, setFailed] = useState(false);
  return enabled && !failed
    ? <InteractiveMap {...props} styleUrl={styleUrl} onUnavailable={() => setFailed(true)} />
    : <Box>{failed && <Typography role="status">Interactive graphics are unavailable in this browser. The standard map remains available.</Typography>}
      <StaticBoundaryMap {...props} /></Box>;
}
