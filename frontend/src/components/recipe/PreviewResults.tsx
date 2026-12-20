import {
  Alert,
  Box,
  Button,
  Chip,
  Collapse,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import ExpandMoreIcon from "@mui/icons-material/ExpandMore";
import { useState } from "react";
import type { ColumnWarning, EdaReport, EdaSection, PipelinePreview } from "../../types";
import { stepDisplayName } from "../../utils/stepDisplay";
import { formatCell } from "./format";

/**
 * Steps that name columns the reference dataset lacks. GraFlex steps skip a missing column
 * rather than failing, so without this a recipe reused on a differently-shaped dataset would
 * quietly do less than it says.
 */
export function ColumnWarnings({ warnings }: { warnings: ColumnWarning[] }) {
  if (warnings.length === 0) return null;
  return (
    <Alert severity="warning" sx={{ mb: 2 }}>
      <Typography variant="body2" sx={{ fontWeight: 600, mb: 0.5 }}>
        Some steps name columns this dataset doesn't have — they would be skipped for those columns.
      </Typography>
      {warnings.map((w) => (
        <Typography key={w.position} variant="body2">
          Step {w.position + 1} ({stepDisplayName(w.step_type)}): {w.missing_columns.join(", ")}
        </Typography>
      ))}
    </Alert>
  );
}

/** The first rows of a preview's transformed sample (no per-step deltas). */
export function PreviewSample({ data }: { data: PipelinePreview }) {
  const sampleColumns = data.sample.length > 0 ? Object.keys(data.sample[0]) : [];
  if (sampleColumns.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        No rows to show.
      </Typography>
    );
  }
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {sampleColumns.map((c) => (
              <TableCell key={c}>{c}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {data.sample.slice(0, 10).map((row, i) => (
            <TableRow key={i}>
              {sampleColumns.map((c) => (
                <TableCell key={c}>{formatCell(row[c])}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}

/**
 * The data-quality report for the potential (uncommitted) result of a recipe. GraFlex ran the
 * recipe in memory and analysed the result — nothing was written.
 */
export function AnalyzeResult({ report }: { report: EdaReport }) {
  return (
    <Box>
      <Typography variant="body2" sx={{ color: "text.secondary", mb: 1 }}>
        {report.row_count} rows (nothing written)
      </Typography>
      <Stack spacing={1}>
        {report.sections.map((section) => (
          <SectionSummary key={section.title} section={section} />
        ))}
      </Stack>
    </Box>
  );
}

/**
 * A readable summary of one EDA section: its scalar values as chips, any notes, and its
 * tables. Short, high-signal tables (outlier bounds) render inline; wide or long ones
 * (flagged-row samples, time gaps) are tucked behind a per-table expander. Empty tables are
 * omitted, so a clean result visibly drops the problem tables a dirty one showed.
 */
export function SectionSummary({ section }: { section: EdaSection }) {
  const valueEntries = Object.entries(section.values);
  const tableEntries = Object.entries(section.tables).filter(
    ([name, rows]) => rows.length > 0 && !HIDDEN_EDA_TABLES.has(name),
  );
  return (
    <Box sx={{ mb: 1 }}>
      <Typography variant="body2" sx={{ fontWeight: 600 }}>
        {section.title}
      </Typography>
      {valueEntries.length > 0 && (
        <Stack direction="row" spacing={0.5} sx={{ flexWrap: "wrap", mt: 0.5 }}>
          {valueEntries.map(([key, value]) => (
            <Chip key={key} size="small" variant="outlined" label={`${key}: ${formatCell(value)}`} />
          ))}
        </Stack>
      )}
      {section.notes.map((note, i) => (
        <Typography key={i} variant="caption" sx={{ color: "text.secondary", display: "block" }}>
          {note}
        </Typography>
      ))}
      {tableEntries.map(([name, rows]) =>
        INLINE_EDA_TABLES.has(name) ? (
          <Box key={name} sx={{ mt: 1 }}>
            <EdaTable rows={rows} />
          </Box>
        ) : (
          <CollapsibleTable key={name} label={edaTableLabel(name)} rows={rows} />
        ),
      )}
    </Box>
  );
}

/** EDA tables shown inline (short + high-signal); every other table is collapsed by default. */
const INLINE_EDA_TABLES = new Set(["outlier_bounds"]);

/**
 * EDA tables never rendered: the Overview `info` (dtype/null grid — leaves a confusing ghost
 * column for a dropped-but-emptied measurement), `describe` (pandas summary whose per-column
 * labels are absent in the JSON, so it reads as an unlabeled grid of numbers), and `freshness`
 * (per-station staleness, but unlabeled rows of raw ISO duration codes — noise when all fresh).
 */
const HIDDEN_EDA_TABLES = new Set(["info", "describe", "freshness"]);

/** A friendlier label for a known EDA table key, falling back to the raw key. */
function edaTableLabel(name: string): string {
  const labels: Record<string, string> = {
    outlier_bounds: "Outlier bounds",
    stuck_value_runs: "Stuck-value runs",
    gaps: "Time gaps",
    duplicate_primary_keys: "Duplicate keys",
    flagged_rows: "Flagged rows",
  };
  return labels[name] ?? name;
}

/** A table tucked behind an expander, labeled with its row count. */
function CollapsibleTable({ label, rows }: { label: string; rows: Record<string, unknown>[] }) {
  const [open, setOpen] = useState(false);
  return (
    <Box sx={{ mt: 1 }}>
      <Button
        size="small"
        onClick={() => setOpen((v) => !v)}
        endIcon={
          <ExpandMoreIcon
            fontSize="small"
            sx={{ transform: open ? "rotate(180deg)" : "none", transition: "0.2s" }}
          />
        }
        sx={{ textTransform: "none", color: "text.secondary", px: 0.5 }}
      >
        {label} ({rows.length})
      </Button>
      <Collapse in={open} unmountOnExit>
        <EdaTable rows={rows} />
      </Collapse>
    </Box>
  );
}

/** Renders EDA table records as a compact MUI table, columns taken from the first row. */
function EdaTable({ rows }: { rows: Record<string, unknown>[] }) {
  const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
  if (columns.length === 0) return null;
  return (
    <Box sx={{ overflowX: "auto" }}>
      <Table size="small">
        <TableHead>
          <TableRow>
            {columns.map((c) => (
              <TableCell key={c}>{c}</TableCell>
            ))}
          </TableRow>
        </TableHead>
        <TableBody>
          {rows.map((row, i) => (
            <TableRow key={i}>
              {columns.map((c) => (
                <TableCell key={c}>{formatCell(row[c])}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </Box>
  );
}
