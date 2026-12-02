import React, { useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { Box, Button, Typography } from "@material-ui/core";

// React owns popup content, retaining the host theme and escaping all text.
// No publication or household property is inserted with setHTML.
export default function MapPopup({ map, library, position, label, onClose, children }) {
  const container = useMemo(() => document.createElement("div"), []);
  const popup = useRef(null), close = useRef(onClose);
  close.current = onClose;
  useEffect(() => {
    let active = true;
    const current = new library.Popup({ closeButton: false, closeOnClick: false,
      focusAfterOpen: false, maxWidth: "340px" })
      .setLngLat(position).setDOMContent(container).addTo(map);
    popup.current = current;
    current.on("close", () => { if (active) close.current(); });
    return () => { active = false; popup.current = null; current.remove(); };
  }, [map, library, container]);
  const positionKey = JSON.stringify(position);
  useEffect(() => { popup.current?.setLngLat(position); }, [positionKey]);
  return createPortal(<Box component="section" role="dialog" aria-label={label}
    onKeyDown={(event) => { if (event.key === "Escape") { event.stopPropagation(); close.current(); } }}
    style={{ maxHeight: 280, overflowY: "auto", overflowWrap: "anywhere" }}>
    <Box display="flex" alignItems="center" justifyContent="space-between">
      <Typography variant="subtitle2">{label}</Typography>
      <Button size="small" aria-label={`Close ${label.toLowerCase()}`} onClick={() => close.current()}>Close</Button>
    </Box>
    {children}
  </Box>, container);
}
