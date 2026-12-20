import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import AppLayout from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import Datasets from "./pages/Datasets";
import DatasetDetails from "./pages/DatasetDetails";
import RecipeLibrary from "./pages/RecipeLibrary";
import RecipeEditorPage from "./pages/RecipeEditor";
import { CLEANING_STAGE, FEATURES_STAGE } from "./components/recipe/stages";
import Pipelines from "./pages/Pipelines";
import PipelineEditor from "./pages/PipelineEditor";

const queryClient = new QueryClient();
const theme = createTheme({ palette: { mode: "light" } });

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <BrowserRouter>
          <Routes>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Dashboard />} />
              <Route path="/datasets" element={<Datasets />} />
              <Route path="/datasets/:id" element={<DatasetDetails />} />
              <Route path="/cleaning" element={<RecipeLibrary definition={CLEANING_STAGE} />} />
              <Route path="/cleaning/new" element={<RecipeEditorPage definition={CLEANING_STAGE} />} />
              <Route path="/cleaning/:name" element={<RecipeEditorPage definition={CLEANING_STAGE} />} />
              <Route path="/features" element={<RecipeLibrary definition={FEATURES_STAGE} />} />
              <Route path="/features/new" element={<RecipeEditorPage definition={FEATURES_STAGE} />} />
              <Route path="/features/:name" element={<RecipeEditorPage definition={FEATURES_STAGE} />} />
              <Route path="/pipelines" element={<Pipelines />} />
              <Route path="/pipelines/:id" element={<PipelineEditor />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}
