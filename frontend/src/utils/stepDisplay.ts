/**
 * Human-readable display metadata for GraFlex pipeline step types (keyed by the raw registry
 * name). GraFlex's step names are terse snake_case identifiers and GraFlex — a data-processing
 * engine — rightly knows nothing about how a UI presents them, so the label + description a user
 * reads live here, in the presentation layer. Unknown/new step types fall back to a prettified
 * version of their raw name (see {@link stepDisplayName}) and no description, so a step added in
 * GraFlex still reads decently until a curated entry is added here.
 *
 * Shared by the Cleaning stage ({@link ../components/forms/StageSection}) and the Pipelines
 * canvas feature-step nodes.
 */
export const STEP_DISPLAY: Record<string, { label: string; description: string }> = {
  replace_sentinels_with_null: {
    label: "Replace sentinel values with null",
    description:
      "Turn a column's declared missing-value sentinels (e.g. -999) into real nulls so later steps don't treat them as readings.",
  },
  drop_duplicate_rows: {
    label: "Drop duplicate rows",
    description: "Remove rows that are identical to another row in every column.",
  },
  drop_duplicate_keys: {
    label: "Drop duplicate keys",
    description:
      "Remove rows that share a primary key with another row (conflicting readings), keeping the first or last.",
  },
  drop_columns: {
    label: "Drop columns",
    description: "Remove the named columns from the cleaned version entirely.",
  },
  drop_rows_missing: {
    label: "Drop rows with missing values",
    description:
      "Drop rows holding a null in any of the named columns (or the schema's non-nullable columns when none are named).",
  },
  fill_missing: {
    label: "Fill missing values",
    description:
      "Fill a column's nulls using the mean, median, mode, a constant, or by carrying a neighbouring value forward/backward.",
  },
  enforce_valid_range: {
    label: "Enforce valid range",
    description:
      "Resolve values outside a column's declared valid range by clipping to the bound, nulling, or dropping the row.",
  },
  handle_outliers: {
    label: "Handle outliers",
    description:
      "Flag statistical outliers from data-driven bounds (IQR, z-score, or quantiles) and clip, null, or drop them.",
  },
  map_unknown_categories: {
    label: "Map unknown categories",
    description:
      "Resolve categorical values outside a column's declared domain by mapping them to a default or nulling them.",
  },
  drop_rows_flagged: {
    label: "Drop flagged rows",
    description:
      "Drop rows that violate their schema's constraints in several columns at once (likely garbage rows).",
  },
  drop_orphaned_foreign_keys: {
    label: "Drop orphaned foreign keys",
    description:
      "Drop rows whose foreign key resolves to no row in another entity's stored version.",
  },
  transform_column: {
    label: "Transform column",
    description:
      "Apply a chain of value transforms to one column (rounding, unit conversion, code remaps, and more).",
  },
  cast_to_declared_types: {
    label: "Cast to declared types",
    description:
      "Cast every column to the type its schema declares, nulling values that will not convert. Best run last.",
  },
  // Feature-engineering steps
  add_calendar_features: {
    label: "Add calendar features",
    description: "Derive calendar columns (hour, day of week, month, and more) from the timestamp.",
  },
  cyclical_encode: {
    label: "Cyclical encode",
    description: "Encode a periodic column (e.g. hour, month) as sine/cosine pairs so its wrap-around is continuous.",
  },
  add_lags: {
    label: "Add lagged values",
    description: "Add columns holding each series' value from N steps earlier (per station, in time order).",
  },
  add_rolling: {
    label: "Add rolling statistics",
    description: "Add rolling-window aggregates (mean, std, min, max, …) over each series.",
  },
  add_difference: {
    label: "Add differences",
    description: "Add the step-to-step change of a column (this value minus the previous one).",
  },
  scale: {
    label: "Scale",
    description: "Scale columns by a fixed factor/offset (not data-fitted — see Normalize for that).",
  },
  one_hot_encode: {
    label: "One-hot encode",
    description: "Expand a categorical column into one 0/1 indicator column per category.",
  },
  join_static_attributes: {
    label: "Join static attributes",
    description: "Pull columns from a static entity (e.g. station metadata) onto the frame, matched by station id.",
  },
  join_timeseries_attributes: {
    label: "Join another time series",
    description: "Pull columns from another timeseries entity (e.g. weather) onto the frame, matched by station id and time.",
  },
  normalize: {
    label: "Normalize",
    description: "Z-score / min-max normalization, fitting statistics from the data (leakage-safe when split-aware).",
  },
  select_features: {
    label: "Select features",
    description: "Keep only the named feature columns (plus the identity columns), dropping the rest.",
  },
};

/** A readable label for a step type, falling back to a prettified raw name. */
export function stepDisplayName(type: string): string {
  if (STEP_DISPLAY[type]) return STEP_DISPLAY[type].label;
  const spaced = type.replace(/_/g, " ").trim();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** A one-line description of a step type, or empty for an unknown/new type. */
export function stepDescription(type: string): string {
  return STEP_DISPLAY[type]?.description ?? "";
}
