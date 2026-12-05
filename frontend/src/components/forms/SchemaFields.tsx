import { MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";

/** A single JSON-Schema property (the subset we render). */
interface SchemaProperty {
  type?: string | string[];
  enum?: unknown[];
  default?: unknown;
  description?: string;
  title?: string;
  items?: { type?: string };
}

interface JsonSchema {
  properties?: Record<string, SchemaProperty>;
  required?: string[];
}

interface SchemaFieldsProps {
  /** The step's JSON Schema (its `model_json_schema()` from GraFlex). */
  schema: JsonSchema;
  /** The current config values for this step. */
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
}

/** Normalize a JSON-Schema `type` (which may be `["string","null"]`) to a single name. */
function primaryType(prop: SchemaProperty): string {
  if (Array.isArray(prop.type)) {
    return prop.type.find((t) => t !== "null") ?? "string";
  }
  return prop.type ?? "string";
}

/**
 * Renders a form for a cleaning step's parameters straight from its JSON Schema, so a step
 * added in GraFlex needs no bespoke UI. Supported field kinds: enum (select), boolean
 * (switch), number/integer (number field), array-of-string (comma-separated text), and
 * string (text). Anything unrecognized falls back to a text field holding raw JSON.
 */
export default function SchemaFields({ schema, value, onChange }: SchemaFieldsProps) {
  const properties = schema.properties ?? {};
  const names = Object.keys(properties);
  const required = new Set(schema.required ?? []);

  if (names.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        This step has no settings.
      </Typography>
    );
  }

  const set = (name: string, fieldValue: unknown) => {
    onChange({ ...value, [name]: fieldValue });
  };

  return (
    <Stack spacing={2} sx={{ mt: 1 }}>
      {names.map((name) => {
        const prop = properties[name];
        const label = (prop.title ?? name) + (required.has(name) ? " *" : "");
        const current = value[name] ?? prop.default;
        const type = primaryType(prop);

        if (prop.enum) {
          return (
            <TextField
              key={name}
              select
              size="small"
              label={label}
              helperText={prop.description}
              value={(current as string | undefined) ?? ""}
              onChange={(e) => set(name, e.target.value)}
            >
              {prop.enum.map((option) => (
                <MenuItem key={String(option)} value={String(option)}>
                  {String(option)}
                </MenuItem>
              ))}
            </TextField>
          );
        }

        if (type === "boolean") {
          return (
            <Stack key={name} direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Switch
                checked={Boolean(current)}
                onChange={(e) => set(name, e.target.checked)}
              />
              <Typography variant="body2" sx={{}}>
                {label}
              </Typography>
            </Stack>
          );
        }

        if (type === "number" || type === "integer") {
          return (
            <TextField
              key={name}
              type="number"
              size="small"
              label={label}
              helperText={prop.description}
              value={current === undefined || current === null ? "" : String(current)}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === "") {
                  set(name, undefined);
                } else {
                  set(name, type === "integer" ? parseInt(raw, 10) : parseFloat(raw));
                }
              }}
            />
          );
        }

        if (type === "array") {
          const asText = Array.isArray(current) ? (current as unknown[]).join(", ") : "";
          return (
            <TextField
              key={name}
              size="small"
              label={label}
              helperText={prop.description ?? "Comma-separated"}
              value={asText}
              onChange={(e) => {
                const parts = e.target.value
                  .split(",")
                  .map((s) => s.trim())
                  .filter((s) => s.length > 0);
                set(name, parts);
              }}
            />
          );
        }

        return (
          <TextField
            key={name}
            size="small"
            label={label}
            helperText={prop.description}
            value={current === undefined || current === null ? "" : String(current)}
            onChange={(e) => set(name, e.target.value === "" ? undefined : e.target.value)}
          />
        );
      })}
    </Stack>
  );
}
