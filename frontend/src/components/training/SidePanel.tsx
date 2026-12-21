import { Box, Divider, IconButton, Paper, Stack, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import type { ReactNode } from "react";

/**
 * The canvas side panel shell shared by the input and block panels: a header (title, optional
 * subtitle and actions), a scrolling body that never scrolls sideways, and a footer pinned to
 * the bottom.
 */
export default function SidePanel({
  title,
  subtitle,
  actions,
  footer,
  onClose,
  children,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Paper
      elevation={8}
      sx={{
        position: "absolute",
        top: 0,
        right: 0,
        bottom: 0,
        width: 380,
        display: "flex",
        flexDirection: "column",
        borderLeft: "1px solid",
        borderColor: "divider",
        borderRadius: 0,
        zIndex: 5,
      }}
    >
      <Box sx={{ px: 2.5, pt: 2, pb: 1.5 }}>
        <Stack direction="row" spacing={0.5} sx={{ alignItems: "center" }}>
          <Typography variant="h6" sx={{ flexGrow: 1, minWidth: 0, lineHeight: 1.3 }} noWrap>
            {title}
          </Typography>
          {actions}
          <IconButton size="small" aria-label="Close panel" onClick={onClose}>
            <CloseIcon fontSize="small" />
          </IconButton>
        </Stack>
        {subtitle && (
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 0.5 }}>
            {subtitle}
          </Typography>
        )}
      </Box>
      <Divider />
      {/* pt keeps the first field's floating label clear of the edge; no sideways scrolling. */}
      <Box sx={{ flexGrow: 1, overflowY: "auto", overflowX: "hidden", px: 2.5, pt: 2.5, pb: 2 }}>
        <Stack spacing={3}>{children}</Stack>
      </Box>
      {footer && (
        <>
          <Divider />
          <Box sx={{ px: 2.5, py: 1.5 }}>{footer}</Box>
        </>
      )}
    </Paper>
  );
}

/** A titled group of fields inside a side panel. */
export function PanelSection({ title, hint, children }: { title: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <Box>
      <Typography
        variant="overline"
        sx={{ display: "block", color: "text.secondary", lineHeight: 1.5, letterSpacing: 0.8, mb: hint ? 0 : 1.25 }}
      >
        {title}
      </Typography>
      {hint && (
        <Typography variant="caption" sx={{ display: "block", color: "text.secondary", mb: 1.25 }}>
          {hint}
        </Typography>
      )}
      <Stack spacing={2}>{children}</Stack>
    </Box>
  );
}
