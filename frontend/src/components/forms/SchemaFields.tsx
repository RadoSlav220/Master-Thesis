import { MenuItem, Stack, Switch, TextField, Typography } from "@mui/material";
import { useEffect, useState, type ReactNode } from "react";

/** A JSON-Schema property, as Pydantic emits it (the subset rendered here). */
interface SchemaProperty {
  type?: string | string[];
  enum?: unknown[];
  const?: unknown;
  default?: unknown;
  description?: string;
  title?: string;
  items?: SchemaProperty;
  $ref?: string;
  anyOf?: SchemaProperty[];
  allOf?: SchemaProperty[];
  properties?: Record<string, SchemaProperty>;
  [key: string]: unknown;
}

interface ObjectSchema {
  properties?: Record<string, SchemaProperty>;
  required?: string[];
  [key: string]: unknown;
}

/** A resolved property: `$ref`/`anyOf`/`allOf` unwrapped to one concrete schema. */
interface Resolved {
  prop: SchemaProperty;
  nullable: boolean;
  /** More than one non-null alternative (e.g. `"all"` or a list) — edited as JSON. */
  union: boolean;
}

/** Follow a local `#/$defs/Name` reference. */
function deref(prop: SchemaProperty, defs: Record<string, unknown> | undefined): SchemaProperty {
  if (prop.$ref && defs) {
    const target = defs[prop.$ref.replace("#/$defs/", "")] as SchemaProperty | undefined;
    if (target) return { ...target, ...prop, $ref: undefined };
  }
  return prop;
}

/** Unwrap `$ref`, single `allOf`, and `anyOf` (dropping its `null` branch). */
function resolveProperty(raw: SchemaProperty, defs?: Record<string, unknown>): Resolved {
  let prop = deref(raw, defs);
  if (prop.allOf && prop.allOf.length === 1) prop = { ...deref(prop.allOf[0], defs), ...prop, allOf: undefined };
  let nullable = Array.isArray(prop.type) && prop.type.includes("null");
  let union = false;
  if (prop.anyOf) {
    const branches = prop.anyOf.map((b) => deref(b, defs));
    const nonNull = branches.filter((b) => b.type !== "null");
    nullable = nullable || nonNull.length < branches.length;
    if (nonNull.length === 1) {
      prop = { ...nonNull[0], description: prop.description, default: prop.default, title: prop.title };
    } else {
      union = true;
    }
  }
  return { prop, nullable, union };
}

/** Normalize a JSON-Schema `type` (which may be `["string","null"]`) to a single name. */
function primaryType(prop: SchemaProperty): string {
  if (Array.isArray(prop.type)) return prop.type.find((t) => t !== "null") ?? "string";
  return prop.type ?? (prop.properties ? "object" : "string");
}

interface SchemaFieldsProps {
  /** The JSON Schema of the object being edited (e.g. a step's `model_json_schema()`). */
  schema: ObjectSchema;
  /** The current values. */
  value: Record<string, unknown>;
  onChange: (next: Record<string, unknown>) => void;
  /** `$defs` that `$ref`s point into (for nested Pydantic models). */
  defs?: Record<string, unknown>;
  /** Properties not to render (e.g. a discriminator, or fields edited elsewhere). */
  exclude?: string[];
  /**
   * Take over one property's editor: return a node to render instead of the default, or
   * `undefined` to keep the default.
   */
  renderField?: (
    name: string,
    current: unknown,
    set: (value: unknown) => void,
    label: string,
  ) => ReactNode | undefined;
  /** Shown when there is nothing to edit. */
  emptyText?: string;
  /** Required fields still empty: shown in the error colour until filled. */
  errorFields?: Set<string>;
}

/**
 * Renders a form straight from a JSON Schema, so a step or block added in GraFlex needs no
 * bespoke UI. Supported: enums (select), booleans (switch), numbers/integers, lists of scalars
 * (comma-separated), and strings; `$ref`/`anyOf`/optional fields are resolved first. Anything
 * structured (nested objects, lists of objects, unions) is edited as JSON.
 */
export default function SchemaFields({
  schema,
  value,
  onChange,
  defs,
  exclude = [],
  renderField,
  emptyText = "This step has no settings.",
  errorFields,
}: SchemaFieldsProps) {
  const properties = schema.properties ?? {};
  const skip = new Set(["spec_version", ...exclude]);
  const names = Object.keys(properties).filter((n) => !skip.has(n));
  const required = new Set(schema.required ?? []);

  if (names.length === 0) {
    return (
      <Typography variant="body2" sx={{ color: "text.secondary" }}>
        {emptyText}
      </Typography>
    );
  }

  const set = (name: string, fieldValue: unknown) => {
    const next = { ...value };
    if (fieldValue === undefined) delete next[name];
    else next[name] = fieldValue;
    onChange(next);
  };

  return (
    <Stack spacing={2} sx={{ mt: 1 }}>
      {names.map((name) => {
        const { prop, nullable, union } = resolveProperty(properties[name], defs);
        const label = (prop.title ?? name) + (required.has(name) ? " *" : "");
        const invalid = errorFields?.has(name) ?? false;
        const current = value[name];
        const shown = current ?? prop.default;
        const custom = renderField?.(name, current, (v) => set(name, v), label);
        if (custom !== undefined) return <div key={name}>{custom}</div>;
        const type = primaryType(prop);

        if (prop.const !== undefined && !union) return null;

        if (prop.enum && !union) {
          return (
            <TextField
              key={name}
              select
              size="small"
              label={label}
              error={invalid}
              helperText={prop.description}
              value={shown === undefined || shown === null ? "" : String(shown)}
              onChange={(e) => set(name, e.target.value === "" ? undefined : e.target.value)}
            >
              {(nullable || !required.has(name)) && (
                <MenuItem value="">
                  <em>Default</em>
                </MenuItem>
              )}
              {prop.enum.map((option) => (
                <MenuItem key={String(option)} value={String(option)}>
                  {String(option)}
                </MenuItem>
              ))}
            </TextField>
          );
        }

        if (!union && type === "boolean") {
          return (
            <Stack key={name} direction="row" spacing={1} sx={{ alignItems: "center" }}>
              <Switch checked={Boolean(shown)} onChange={(e) => set(name, e.target.checked)} />
              <Typography variant="body2">{label}</Typography>
            </Stack>
          );
        }

        if (!union && (type === "number" || type === "integer")) {
          return (
            <TextField
              key={name}
              type="number"
              size="small"
              label={label}
              error={invalid}
              helperText={prop.description}
              value={shown === undefined || shown === null ? "" : String(shown)}
              onChange={(e) => {
                const raw = e.target.value;
                if (raw === "") set(name, undefined);
                else set(name, type === "integer" ? parseInt(raw, 10) : parseFloat(raw));
              }}
            />
          );
        }

        const itemType = prop.items ? primaryType(resolveProperty(prop.items, defs).prop) : undefined;
        if (!union && type === "array" && (itemType === "string" || itemType === "number" || itemType === "integer")) {
          const asText = Array.isArray(shown) ? (shown as unknown[]).join(", ") : "";
          return (
            <ListField
              key={name}
              label={label}
              error={invalid}
              helperText={prop.description ?? "Comma-separated"}
              text={asText}
              numeric={itemType !== "string"}
              onChange={(list) => set(name, list)}
            />
          );
        }

        if (!union && type === "string") {
          return (
            <TextField
              key={name}
              size="small"
              label={label}
              error={invalid}
              helperText={prop.description}
              value={shown === undefined || shown === null ? "" : String(shown)}
              onChange={(e) => set(name, e.target.value === "" ? undefined : e.target.value)}
            />
          );
        }

        return (
          <JsonField
            key={name}
            label={label}
            helperText={prop.description}
            value={current}
            placeholder={prop.default !== undefined ? JSON.stringify(prop.default) : undefined}
            onChange={(v) => set(name, v)}
          />
        );
      })}
    </Stack>
  );
}

/** A comma-separated list of scalars, parsed as you type (numbers when `numeric`). */
function ListField({
  label,
  helperText,
  text,
  numeric,
  error = false,
  onChange,
}: {
  label: string;
  error?: boolean;
  helperText?: string;
  text: string;
  numeric: boolean;
  onChange: (list: unknown[] | undefined) => void;
}) {
  const [draft, setDraft] = useState(text);
  useEffect(() => setDraft(text), [text]);
  return (
    <TextField
      size="small"
      label={label}
      error={error}
      helperText={helperText}
      value={draft}
      onChange={(e) => {
        setDraft(e.target.value);
        const parts = e.target.value
          .split(",")
          .map((s) => s.trim())
          .filter((s) => s.length > 0);
        onChange(parts.length === 0 ? undefined : numeric ? parts.map(Number).filter((n) => !Number.isNaN(n)) : parts);
      }}
    />
  );
}

/** Edit any JSON value as text; applied when it parses (empty clears it back to the default). */
function JsonField({
  label,
  helperText,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  helperText?: string;
  value: unknown;
  placeholder?: string;
  onChange: (value: unknown) => void;
}) {
  const serialized = value === undefined ? "" : JSON.stringify(value);
  const [draft, setDraft] = useState(serialized);
  const [invalid, setInvalid] = useState(false);
  useEffect(() => {
    setDraft(serialized);
    setInvalid(false);
  }, [serialized]);
  return (
    <TextField
      size="small"
      multiline
      minRows={1}
      maxRows={8}
      label={`${label} (JSON)`}
      placeholder={placeholder}
      helperText={invalid ? "Not valid JSON" : helperText}
      error={invalid}
      value={draft}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        if (draft.trim() === "") {
          setInvalid(false);
          onChange(undefined);
          return;
        }
        try {
          onChange(JSON.parse(draft));
          setInvalid(false);
        } catch {
          setInvalid(true);
        }
      }}
      slotProps={{ input: { sx: { fontFamily: "monospace", fontSize: 13 } } }}
    />
  );
}
