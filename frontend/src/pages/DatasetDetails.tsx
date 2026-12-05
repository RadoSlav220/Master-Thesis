import {
  Alert,
  Box,
  Button,
  Card,
  CardContent,
  Chip,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import ArrowBackIcon from "@mui/icons-material/ArrowBack";
import DownloadIcon from "@mui/icons-material/Download";
import { useNavigate, useParams } from "react-router-dom";
import { useMemo } from "react";
import PageHeader from "../components/common/PageHeader";
import GeoJsonMap from "../map/GeoJsonMap";
import {
  useDataset,
  useDatasetMeasurements,
  useDatasetStations,
  useDatasetStats,
  useDownloadDataset,
} from "../hooks/useDatasets";
import { isDownloadable, isStationDataset } from "../utils/datasetHelpers";
import type {
  ColumnRole,
  GeoJsonFeature,
  GeoJsonFeatureCollection,
  StationMeasurementRenames,
  StationUploadMapping,
} from "../types";

/** Max measurement rows shown in the dataset detail preview table. */
const MEASUREMENT_PREVIEW_LIMIT = 50;

const ROLE_LABELS: Record<ColumnRole, string> = {
  STATION_ID: "Station ID",
  LATITUDE: "Latitude",
  LONGITUDE: "Longitude",
  TIMESTAMP: "Timestamp",
  STATION_ATTRIBUTE: "Station attribute",
  MEASUREMENT: "Measurement",
  IGNORE: "Ignore",
};

/** Serialize a dataset's column-role mapping (+ renames) to a JSON file and download it. */
function exportMapping(
  datasetName: string,
  mapping: StationUploadMapping,
  renames: StationMeasurementRenames | null | undefined,
) {
  const payload = {
    mapping,
    ...(renames && Object.keys(renames).length > 0 ? { renames } : {}),
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `${datasetName.replace(/\s+/g, "-").toLowerCase() || "dataset"}-mapping.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default function DatasetDetails() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const dataset = useDataset(id);
  const download = useDownloadDataset();

  // A station-based upload stores its data relationally (stations + measurements),
  // not as file content — so it has no GeoJSON and its Download action would fail on
  // null content. Detect it and show the relational tables instead.
  const isStation = dataset.data ? isStationDataset(dataset.data) : false;

  const stations = useDatasetStations(isStation ? id : null);
  const measurements = useDatasetMeasurements(isStation ? id : null, MEASUREMENT_PREVIEW_LIMIT);
  const stats = useDatasetStats(isStation ? id : null);

  // Build a point FeatureCollection from the stations so they render on the map
  // (dots + click-to-show-metadata popup). Stations without coordinates are skipped.
  const stationFeatureCollection = useMemo<GeoJsonFeatureCollection | null>(() => {
    if (!stations.data) return null;
    const features: GeoJsonFeature[] = stations.data
      .filter((s) => s.latitude != null && s.longitude != null)
      .map((s) => {
        const properties: Record<string, unknown> = { stationId: s.stationExternalId };
        if (s.attributes) {
          try {
            Object.assign(properties, JSON.parse(s.attributes) as Record<string, unknown>);
          } catch {
            properties.attributes = s.attributes;
          }
        }
        return {
          type: "Feature",
          properties,
          geometry: { type: "Point", coordinates: [s.longitude as number, s.latitude as number] },
        };
      });
    return { type: "FeatureCollection", features };
  }, [stations.data]);

  const plottableStationCount = stationFeatureCollection?.features.length ?? 0;

  // The measurement table is wide (matching storage): one column per measurement type,
  // the sorted union of every type seen across the shown rows.
  const measurementTypes = useMemo<string[]>(() => {
    const set = new Set<string>();
    for (const m of measurements.data ?? []) {
      for (const type of Object.keys(m.values)) set.add(type);
    }
    return Array.from(set).sort();
  }, [measurements.data]);

  const canDownload = dataset.data ? isDownloadable(dataset.data) : false;

  // The column-role mapping the user authored at upload, stored in provenance. Shown as a
  // read-only panel and exportable as JSON (re-importable in Create Dataset).
  const provenance = dataset.data?.provenance ?? null;
  const uploadMapping = provenance?.mapping ?? null;
  const uploadRenames = provenance?.renames ?? null;
  const mappingFiles = uploadMapping ? Object.keys(uploadMapping) : [];

  return (
    <>
      <PageHeader title="Dataset Details" />
      <Stack direction="row" spacing={1} sx={{ mb: 2 }}>
        <Button startIcon={<ArrowBackIcon />} onClick={() => navigate("/datasets")}>
          Back to datasets
        </Button>
        {canDownload && (
          <Button
            startIcon={<DownloadIcon />}
            onClick={() => download.mutate(id)}
            disabled={download.isPending}
          >
            Download
          </Button>
        )}
      </Stack>

      {download.isError && (
        <Alert severity="error" sx={{ mb: 2 }}>
          Download failed — the dataset may be empty or unavailable.
        </Alert>
      )}

      {dataset.isLoading && <CircularProgress />}
      {dataset.isError && <Alert severity="error">Failed to load dataset.</Alert>}

      {dataset.data && (
        <Stack spacing={3} sx={{}}>
          <Card>
            <CardContent>
              <Typography variant="h5" gutterBottom>
                {dataset.data.name}
              </Typography>
              <Stack direction="row" spacing={1} sx={{ mb: 2, flexWrap: "wrap" }}>
                <Chip label={dataset.data.type} />
                {dataset.data.datasetOrigin && (
                  <Chip label={dataset.data.datasetOrigin} variant="outlined" />
                )}
              </Stack>
              <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                {dataset.data.description || "No description."}
              </Typography>
            </CardContent>
          </Card>

          {uploadMapping && mappingFiles.length > 0 && (
            <Card>
              <CardContent>
                <Stack
                  direction="row"
                  spacing={1}
                  sx={{ alignItems: "center", mb: 2, flexWrap: "wrap" }}
                >
                  <Typography variant="h6" sx={{}}>
                    Column mapping
                  </Typography>
                  <Box sx={{ flexGrow: 1 }} />
                  <Button
                    size="small"
                    startIcon={<DownloadIcon />}
                    onClick={() =>
                      exportMapping(dataset.data.name, uploadMapping, uploadRenames)
                    }
                  >
                    Export
                  </Button>
                </Stack>
                <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
                  The role assigned to each column at upload. Export it to reuse the same
                  mapping when creating another dataset.
                </Typography>
                {mappingFiles.map((file) => {
                  const columns = uploadMapping[file] ?? {};
                  const fileRenames = uploadRenames?.[file] ?? {};
                  return (
                    <Box key={file} sx={{ mb: 2 }}>
                      <Typography variant="subtitle2" sx={{ mb: 1 }}>
                        {file}
                      </Typography>
                      <Table size="small">
                        <TableHead>
                          <TableRow>
                            <TableCell sx={{ width: "40%" }}>Column</TableCell>
                            <TableCell sx={{ width: "30%" }}>Role</TableCell>
                            <TableCell>Measurement name</TableCell>
                          </TableRow>
                        </TableHead>
                        <TableBody>
                          {Object.entries(columns).map(([col, role]) => (
                            <TableRow key={col}>
                              <TableCell>{col}</TableCell>
                              <TableCell>{ROLE_LABELS[role] ?? role}</TableCell>
                              <TableCell>
                                {role === "MEASUREMENT" ? fileRenames[col] ?? col : "—"}
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </Box>
                  );
                })}
              </CardContent>
            </Card>
          )}

          {isStation && (
            <>
              {stats.data && (
                <Card>
                  <CardContent>
                    <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap" }}>
                      <Chip label={`${stats.data.stationCount} stations`} />
                      <Chip label={`${stats.data.measurementCount} measurements`} />
                    </Stack>
                  </CardContent>
                </Card>
              )}
              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Stations {stations.data ? `(${stations.data.length})` : ""}
                  </Typography>
                  {stations.isLoading && <CircularProgress size={24} />}
                  {stations.isError && (
                    <Alert severity="error">Failed to load stations.</Alert>
                  )}
                  {stations.data && (
                    <>
                      <GeoJsonMap data={stationFeatureCollection} />
                      {stations.data.length > 0 && plottableStationCount === 0 && (
                        <Alert severity="info" sx={{ mt: 1 }}>
                          None of the {stations.data.length} station(s) have coordinates to plot.
                        </Alert>
                      )}
                      {plottableStationCount < stations.data.length &&
                        plottableStationCount > 0 && (
                          <Alert severity="info" sx={{ mt: 1 }}>
                            {stations.data.length - plottableStationCount} station(s) without
                            coordinates are not shown on the map.
                          </Alert>
                        )}
                    </>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardContent>
                  <Typography variant="h6" gutterBottom>
                    Measurements{" "}
                    {measurements.data
                      ? measurements.data.length === MEASUREMENT_PREVIEW_LIMIT
                        ? `(showing first ${measurements.data.length})`
                        : `(showing ${measurements.data.length})`
                      : ""}
                  </Typography>
                  {measurements.isLoading && <CircularProgress size={24} />}
                  {measurements.isError && (
                    <Alert severity="error">Failed to load measurements.</Alert>
                  )}
                  {measurements.data && (
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>Station ID</TableCell>
                          <TableCell>Timestamp</TableCell>
                          {measurementTypes.map((type) => (
                            <TableCell key={type} align="right">
                              {type}
                            </TableCell>
                          ))}
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {measurements.data.map((m, i) => (
                          <TableRow key={`${m.stationExternalId}-${m.timestamp ?? i}`}>
                            <TableCell>{m.stationExternalId}</TableCell>
                            <TableCell>
                              {m.timestamp ? new Date(m.timestamp).toLocaleString() : "—"}
                            </TableCell>
                            {measurementTypes.map((type) => (
                              <TableCell key={type} align="right">
                                {m.values[type] ?? "—"}
                              </TableCell>
                            ))}
                          </TableRow>
                        ))}
                        {measurements.data.length === 0 && (
                          <TableRow>
                            <TableCell colSpan={2 + measurementTypes.length} align="center">
                              No measurements.
                            </TableCell>
                          </TableRow>
                        )}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </>
          )}
        </Stack>
      )}
    </>
  );
}
