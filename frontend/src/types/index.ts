export type DatasetType = "CSV";

export type DatasetOrigin = "UPLOAD";

/**
 * Origin-specific provenance, discriminated by `type` (mirrors the backend
 * `UploadProvenance`). For an `UPLOAD` dataset it carries the user-authored column-role
 * `mapping` (and any measurement `renames`) plus the GraFlex entity/version pointers. All
 * detail fields are optional — a plain upload stores none.
 */
export type DatasetProvenance = {
  type: "UPLOAD";
  mapping?: StationUploadMapping | null;
  renames?: StationMeasurementRenames | null;
  graflexStationEntity?: string | null;
  graflexStationVersion?: number | null;
  graflexMeasurementEntity?: string | null;
  graflexMeasurementVersion?: number | null;
  projectId?: string | null;
};

export interface Dataset {
  id: string;
  name: string;
  type: string;
  description: string | null;
  datasetOrigin: DatasetOrigin;
  provenance: DatasetProvenance | null;
  createdAt: string;
}

export interface CreateDatasetRequest {
  name: string;
  type: DatasetType;
  description?: string;
}

export interface UpdateDatasetRequest {
  name: string;
  description?: string;
}

/** A column's assigned role in a station-based CSV upload. */
export type ColumnRole =
  | "STATION_ID"
  | "LATITUDE"
  | "LONGITUDE"
  | "TIMESTAMP"
  | "STATION_ATTRIBUTE"
  | "MEASUREMENT"
  | "IGNORE";

/** Per-file column-role mapping sent with a station upload: filename -> (column -> role). */
export type StationUploadMapping = Record<string, Record<string, ColumnRole>>;

/**
 * Optional per-file canonical names for MEASUREMENT columns, sent with a station
 * upload: filename -> (column -> canonical measurement name). Columns renamed to the
 * same name are unified into one measurement type.
 */
export type StationMeasurementRenames = Record<string, Record<string, string>>;

export interface Station {
  id: string;
  stationExternalId: string;
  latitude: number | null;
  longitude: number | null;
  attributes: string | null;
}

/** A wide measurement row: a station/timestamp identity + per-type numeric readings. */
export interface Measurement {
  stationExternalId: string;
  timestamp: string | null;
  /** measurement type -> numeric value (missing types omitted). */
  values: Record<string, number>;
}

export interface DatasetStats {
  stationCount: number;
  measurementCount: number;
}

/** A pipeline step GraFlex offers (cleaning), with its param JSON Schema. */
export interface PipelineStep {
  name: string;
  /** JSON Schema (draft 2020-12) of the step's config; the UI renders a form from it. */
  schema: Record<string, unknown>;
}

/** One chosen step in a pipeline recipe: a step type + its filled-in params. */
export interface PipelineStepSpec {
  type: string;
  config: Record<string, unknown>;
}

/** What one pipeline step did to the frame (per-step delta from GraFlex). */
export interface StepOutcome {
  position: number;
  step_type: string;
  rows_in: number;
  rows_out: number;
  columns_added: string[];
  columns_dropped: string[];
  duration_seconds: number;
}

/** The result of a pipeline-stage preview (a dry-run that writes nothing). */
export interface PipelinePreview {
  entity: string;
  rows_in: number;
  rows_out: number;
  columns_in: string[];
  columns_out: string[];
  sample: Record<string, unknown>[];
  steps: StepOutcome[];
  /** Steps naming columns the dataset lacks. */
  warnings?: ColumnWarning[] | null;
  /** On a features preview chained after a saved cleaning recipe: which version ran, and its row counts. */
  cleaning?: { name: string; version: number; rows_in: number; rows_out: number } | null;
}

/** A recipe step that names columns the reference dataset lacks (GraFlex would skip them). */
export interface ColumnWarning {
  position: number;
  step_type: string;
  missing_columns: string[];
}

/** A pipeline stage with a reusable recipe library. */
export type RecipeStage = "cleaning" | "features";

/** A saved recipe by name and version (`"latest"` or a number, as a string). */
export interface RecipeRef {
  name: string;
  version: string;
}

/**
 * One version of a reusable stage recipe (cleaning or features) from GraFlex's library. Recipes belong to no
 * dataset; a dataset is only picked to preview one. `config` is GraFlex's stored config body
 * (snake_case): its ordered `steps` plus the source/target versions. `created` is set only on
 * a save response — whether that save wrote a new version.
 */
export interface Recipe {
  name: string;
  version: number;
  digest: string;
  created_at: string | null;
  config: {
    steps?: PipelineStepSpec[];
    source_version?: DatasetVersion;
    target_version?: DatasetVersion;
    sort_before_running?: boolean;
  };
  created?: boolean;
}

/** One section of an EDA (data-quality) report. */
export interface EdaSection {
  title: string;
  values: Record<string, unknown>;
  tables: Record<string, Record<string, unknown>[]>;
  notes: string[];
}

/** A read-only EDA report for one stored version (`raw`, `cleaned`, or `features`). */
export interface EdaReport {
  entity: string;
  version: string;
  row_count: number;
  sections: EdaSection[];
  /** Steps naming columns the dataset lacks (set when analysing an unsaved cleaning recipe). */
  warnings?: ColumnWarning[] | null;
}

export type DatasetVersion = "raw" | "cleaned" | "features";

/** A JSON Schema object as Pydantic emits it (the subset the UI reads). */
export type JsonSchema = Record<string, unknown> & {
  properties?: Record<string, Record<string, unknown>>;
  required?: string[];
  $defs?: Record<string, JsonSchema>;
};

/** One registered training component (graph layer, head, optimiser, ...) and its options schema. */
export interface TrainingComponent {
  name: string;
  schema: JsonSchema;
}

/**
 * Where a training config names a registered component: in `model`'s `field` (or on the model
 * itself when `field` is null) the component's name sits under `kind_key`, its options under
 * `config_key`; `many` marks a list of them.
 */
export interface ComponentField {
  model: string;
  field: string | null;
  registry: string;
  kind_key: string;
  config_key: string;
  many: boolean;
}

/** Everything GraFlex says a training config can hold (`GET /training/schema`). */
export interface TrainingSchema {
  training_schema: JsonSchema;
  split_schema: JsonSchema;
  /** Block kind (`data`, `graph`, ...) → its model name in `training_schema.$defs`. */
  block_models: Record<string, string>;
  components: Record<string, TrainingComponent[]>;
  component_fields: ComponentField[];
  /** Block fields that name another block (`input`, `inputs`, `source`, ...). */
  block_references: string[];
}

/** The outcome of validating a training config (`POST /training/validate`); nothing runs. */
export interface TrainingValidation {
  valid: boolean;
  errors: { loc: string; message: string }[];
  warnings: string[];
}

/**
 * One input of a pipeline: a dataset with the cleaning and feature recipes applied to it (by
 * name, version pinned or `latest`). Training `data`/`points` blocks read an input. It is
 * labelled by its dataset (see `inputLabel`), so it carries no name of its own.
 */
export interface PipelineInput {
  id: string;
  datasetId: string | null;
  cleaning: RecipeRef | null;
  features: RecipeRef | null;
}

/**
 * One GraFlex training block. `config` is the block's own GraFlex config (`name` and every
 * field except `kind`); a `data`/`points` block's dataset tables are not stored — `input`
 * names the pipeline input they are filled in from.
 */
export interface TrainingBlock {
  id: string;
  kind: string;
  input?: string | null;
  config: Record<string, unknown>;
}

/**
 * What a pipeline stores (opaque to the backend): its inputs and the training stage modelled
 * over them — the block network, model and optimisation settings, the split, and where each
 * block sits on the canvas. The training stage is modelled and validated, not executed yet.
 */
export interface PipelineSpec {
  kind: "pipeline/v2";
  inputs: PipelineInput[];
  network: { blocks: TrainingBlock[]; model: Record<string, unknown> };
  optimisation: Record<string, unknown>;
  split: Record<string, unknown>;
  layout: Record<string, { x: number; y: number }>;
}

/** A pipeline: named inputs (dataset + recipes) and a modelled training stage. */
export interface Pipeline {
  id: string;
  name: string;
  description: string | null;
  /** The stored spec; `null` (or an older shape) for a pipeline with nothing saved yet. */
  graph: PipelineSpec | Record<string, unknown> | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreatePipelineRequest {
  name: string;
  description?: string;
  graph?: PipelineSpec;
}

export interface UpdatePipelineRequest {
  name: string;
  description?: string;
  graph?: PipelineSpec;
}

/** Minimal GeoJSON types (subset of the spec we render). */
export type GeoJsonGeometryType =
  | "Point"
  | "MultiPoint"
  | "LineString"
  | "MultiLineString"
  | "Polygon"
  | "MultiPolygon";

export interface GeoJsonGeometry {
  type: GeoJsonGeometryType;
  coordinates: unknown;
}

export interface GeoJsonFeature {
  type: "Feature";
  properties: Record<string, unknown> | null;
  geometry: GeoJsonGeometry | null;
}

export interface GeoJsonFeatureCollection {
  type: "FeatureCollection";
  features: GeoJsonFeature[];
}
