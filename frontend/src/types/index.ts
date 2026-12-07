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
}

/** The result of committing a pipeline-stage recipe (writes the output version). */
export interface PipelineResult {
  entity: string;
  version: string;
  write: Record<string, unknown>;
  steps: StepOutcome[];
  saved_config: string | null;
}

/**
 * The recipe last committed for a dataset's measurement entity, read back so the applied
 * steps stay visible after a reload. `config` is GraFlex's stored config body (snake_case):
 * its ordered `steps` plus the source/target versions.
 */
export interface PipelineRecipe {
  entity: string;
  name: string;
  config?: {
    steps?: PipelineStepSpec[];
    source_version?: DatasetVersion;
    target_version?: DatasetVersion;
    sort_before_running?: boolean;
  };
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
}

export type DatasetVersion = "raw" | "cleaned" | "features";

/**
 * A node in a pipeline DAG:
 * - `source` — a cleaned dataset, a starting point;
 * - `step` — one GraFlex feature-engineering step applied to its input;
 * - `merge` — combines two or more upstream nodes into one (a join of datasets/states).
 * `position` is the canvas coordinate; `data` carries the node-kind-specific payload.
 */
export interface PipelineNode {
  id: string;
  kind: "source" | "step" | "merge";
  position: { x: number; y: number };
  data: {
    /** Source node: the dataset this node reads from, and a display label. */
    datasetId?: string;
    label?: string;
    /** Step node: the GraFlex feature-step type and its filled-in params. */
    stepType?: string;
    config?: Record<string, unknown>;
  };
}

/** A directed edge in a pipeline DAG: data flows from `source` node to `target` node. */
export interface PipelineEdge {
  id: string;
  source: string;
  target: string;
}

/** The whole pipeline DAG: nodes plus the edges connecting them. */
export interface PipelineGraph {
  nodes: PipelineNode[];
  edges: PipelineEdge[];
}

/** A feature-engineering pipeline (a saved DAG authored on the Pipelines canvas). */
export interface Pipeline {
  id: string;
  name: string;
  description: string | null;
  graph: PipelineGraph | null;
  createdAt: string;
  updatedAt: string | null;
}

export interface CreatePipelineRequest {
  name: string;
  description?: string;
  graph?: PipelineGraph;
}

export interface UpdatePipelineRequest {
  name: string;
  description?: string;
  graph?: PipelineGraph;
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
