import type { PipelineStep, PipelineStepSpec } from "../../types";

/** Serialize a recipe's steps to a JSON file and trigger a client-side download. */
export function downloadRecipeJson(name: string, stage: string, steps: PipelineStepSpec[]) {
  const payload = { name, stage, steps };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const safe = name.trim().replace(/[^A-Za-z0-9_.-]+/g, "-") || stage;
  link.download = `${safe}-recipe.json`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export type ImportResult =
  | { ok: true; steps: PipelineStepSpec[]; dropped: string[] }
  | { ok: false; message: string };

/**
 * Parse an exported recipe file, keeping only steps whose type GraFlex still offers (unknown
 * ones are reported in `dropped`). GraFlex validates each step's params on preview/save, so
 * only the step type is guarded here.
 */
export async function parseRecipeFile(file: File, available: PipelineStep[]): Promise<ImportResult> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(await file.text());
  } catch {
    return { ok: false, message: "Not a valid JSON file." };
  }
  const rawSteps = (parsed as { steps?: unknown })?.steps;
  if (!Array.isArray(rawSteps)) {
    return { ok: false, message: "No steps found in that file." };
  }
  const known = new Set(available.map((s) => s.name));
  const steps: PipelineStepSpec[] = [];
  const dropped: string[] = [];
  for (const step of rawSteps) {
    const type = (step as { type?: unknown })?.type;
    if (typeof type !== "string") continue;
    const config = (step as { config?: unknown }).config;
    if (known.has(type)) {
      steps.push({ type, config: (config ?? {}) as Record<string, unknown> });
    } else {
      dropped.push(type);
    }
  }
  return { ok: true, steps, dropped };
}
