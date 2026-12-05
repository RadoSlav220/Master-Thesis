import { Alert } from "@mui/material";
import PageHeader from "../components/common/PageHeader";

/**
 * Placeholder for the Pipelines tab — reserved for future work on composing cleaning (and later
 * feature-engineering) stages into reusable, end-to-end pipelines.
 */
export default function Pipelines() {
  return (
    <>
      <PageHeader title="Pipelines" />
      <Alert severity="info">Pipelines are coming soon.</Alert>
    </>
  );
}
