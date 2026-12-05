import { Stack } from "@mui/material";
import StorageIcon from "@mui/icons-material/Storage";
import StatCard from "../components/common/StatCard";
import PageHeader from "../components/common/PageHeader";
import { useDatasets } from "../hooks/useDatasets";

export default function Dashboard() {
  const datasets = useDatasets();

  const count = (n?: number, loading?: boolean) => (loading ? "…" : (n ?? 0));

  return (
    <>
      <PageHeader title="Dashboard" />
      <Stack direction={{ xs: "column", sm: "row" }} spacing={3} sx={{}}>
        <StatCard
          label="Datasets"
          icon={<StorageIcon fontSize="small" />}
          value={count(datasets.data?.length, datasets.isLoading)}
        />
      </Stack>
    </>
  );
}
