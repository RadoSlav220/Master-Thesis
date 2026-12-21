import { Box, Button, IconButton, MenuItem, Stack, TextField, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import DeleteIcon from "@mui/icons-material/Delete";
import type { ComponentField, TrainingComponent } from "../../types";
import SchemaFields from "../forms/SchemaFields";

type Entry = Record<string, unknown>;

/**
 * Choose a registered training component (a graph layer, head, optimiser, ...) from GraFlex's
 * catalog and fill its options from that component's own schema. `spec` says where the name
 * and options sit (`kind_key`/`config_key`) and whether it is a list.
 */
export default function ComponentPicker({
  label,
  spec,
  components,
  value,
  onChange,
  description,
}: {
  label: string;
  spec: ComponentField;
  components: TrainingComponent[];
  value: unknown;
  onChange: (next: unknown) => void;
  description?: string;
}) {
  if (spec.many) {
    const list = Array.isArray(value) ? (value as Entry[]) : [];
    return (
      <Box>
        <Typography variant="body2" sx={{ fontWeight: 600 }}>
          {label}
        </Typography>
        {description && (
          <Typography variant="caption" sx={{ color: "text.secondary", display: "block" }}>
            {description}
          </Typography>
        )}
        <Stack spacing={1.5} sx={{ mt: 1 }}>
          {list.map((entry, i) => (
            <Stack key={i} direction="row" spacing={1} sx={{ alignItems: "flex-start" }}>
              <Box sx={{ flexGrow: 1 }}>
                <Single
                  label={`${label} ${i + 1}`}
                  spec={spec}
                  components={components}
                  entry={entry}
                  allowNone={false}
                  onChange={(next) => onChange(list.map((e, j) => (j === i ? next : e)).filter(Boolean))}
                />
              </Box>
              <IconButton size="small" aria-label="Remove" onClick={() => onChange(list.filter((_, j) => j !== i))}>
                <DeleteIcon fontSize="small" />
              </IconButton>
            </Stack>
          ))}
        </Stack>
        <Button
          size="small"
          startIcon={<AddIcon />}
          sx={{ mt: 1 }}
          disabled={components.length === 0}
          onClick={() => onChange([...list, { [spec.kind_key]: components[0].name }])}
        >
          Add
        </Button>
      </Box>
    );
  }
  return (
    <Box>
      <Single
        label={label}
        spec={spec}
        components={components}
        entry={(value as Entry | null | undefined) ?? null}
        allowNone
        description={description}
        onChange={onChange}
      />
    </Box>
  );
}

function Single({
  label,
  spec,
  components,
  entry,
  allowNone,
  description,
  onChange,
}: {
  label: string;
  spec: ComponentField;
  components: TrainingComponent[];
  entry: Entry | null;
  allowNone: boolean;
  description?: string;
  onChange: (next: Entry | undefined) => void;
}) {
  const kind = entry ? String(entry[spec.kind_key] ?? "") : "";
  const chosen = components.find((c) => c.name === kind);
  const options = (entry?.[spec.config_key] as Record<string, unknown> | undefined) ?? {};
  return (
    <Stack spacing={1}>
      <TextField
        select
        size="small"
        label={label}
        helperText={description}
        value={kind}
        onChange={(e) =>
          onChange(e.target.value ? { ...(entry ?? {}), [spec.kind_key]: e.target.value, [spec.config_key]: {} } : undefined)
        }
      >
        {allowNone && (
          <MenuItem value="">
            <em>Default</em>
          </MenuItem>
        )}
        {kind && !chosen && <MenuItem value={kind}>{kind} (unknown)</MenuItem>}
        {components.map((c) => (
          <MenuItem key={c.name} value={c.name}>
            {c.name}
          </MenuItem>
        ))}
      </TextField>
      {chosen && Object.keys(chosen.schema.properties ?? {}).filter((p) => p !== "spec_version").length > 0 && (
        <Box sx={{ pl: 2, borderLeft: "2px solid", borderColor: "divider" }}>
          <SchemaFields
            schema={chosen.schema}
            defs={chosen.schema.$defs}
            value={options}
            onChange={(next) => onChange({ ...(entry ?? {}), [spec.config_key]: next })}
          />
        </Box>
      )}
    </Stack>
  );
}
