import { Box, IconButton, Stack, Tooltip, Typography } from "@mui/material";
import InfoOutlinedIcon from "@mui/icons-material/InfoOutlined";

/** One sample line per arrow style, matching the canvas edges' colours and dash patterns. */
const ROWS: { stroke: string; dash?: string; width: number; label: string }[] = [
  { stroke: "#2e7d32", width: 2.5, label: "The input a data/points block reads (in the input's colour)" },
  { stroke: "#1976d2", width: 2.5, label: "A block reads the block it names" },
  { stroke: "#1976d2", dash: "6 4", width: 2.5, label: "A block reads the block before it" },
  { stroke: "#90a4ae", dash: "2 4", width: 1.5, label: "A view's data source" },
];

function Sample({ stroke, dash, width }: { stroke: string; dash?: string; width: number }) {
  return (
    <svg width="44" height="12" aria-hidden>
      <line x1="2" y1="6" x2="34" y2="6" stroke={stroke} strokeWidth={width} strokeDasharray={dash} />
      <path d="M34 2 L42 6 L34 10 Z" fill={stroke} />
    </svg>
  );
}

/** An ⓘ button whose tooltip explains what the canvas arrows mean and how to set links. */
export default function CanvasLegend() {
  return (
    <Tooltip
      placement="bottom-start"
      arrow
      slotProps={{
        tooltip: {
          sx: {
            bgcolor: "background.paper",
            color: "text.primary",
            boxShadow: 4,
            border: "1px solid",
            borderColor: "divider",
            p: 1.5,
            maxWidth: 360,
          },
        },
        arrow: { sx: { color: "background.paper", "&::before": { border: "1px solid", borderColor: "divider" } } },
      }}
      title={
        <Box>
          <Typography variant="subtitle2" sx={{ mb: 1 }}>
            Arrows
          </Typography>
          <Stack spacing={0.75}>
            {ROWS.map((row) => (
              <Stack key={row.label} direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
                <Sample stroke={row.stroke} dash={row.dash} width={row.width} />
                <Typography variant="body2">{row.label}</Typography>
              </Stack>
            ))}
          </Stack>
          <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.25 }}>
            Set links with a node's “+”, or in a block's side panel.
          </Typography>
        </Box>
      }
    >
      <IconButton size="small" aria-label="What the arrows mean">
        <InfoOutlinedIcon fontSize="small" />
      </IconButton>
    </Tooltip>
  );
}
