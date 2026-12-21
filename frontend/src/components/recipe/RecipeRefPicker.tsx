import { MenuItem, Stack, TextField } from "@mui/material";
import { useRecipeVersions, useRecipes } from "../../hooks/useRecipes";
import type { RecipeRef, RecipeStage } from "../../types";

/**
 * Pick a saved recipe of `stage` by name, and its version (`latest`, or a pinned number). Used
 * wherever one stage refers to another's recipe — a features recipe's preview, a pipeline input.
 * Pinning a number keeps what is referenced from changing when the recipe gets a new version.
 */
export default function RecipeRefPicker({
  stage,
  label,
  value,
  onChange,
  allowNone = false,
  noneLabel = "None",
  size = "small",
  fullWidth = false,
}: {
  stage: RecipeStage;
  label: string;
  value: RecipeRef | null;
  onChange: (next: RecipeRef | null) => void;
  /** Offer a "None" choice (e.g. a pipeline input with no features recipe). */
  allowNone?: boolean;
  /** What the "None" choice is called, e.g. "None (use raw data)". */
  noneLabel?: string;
  size?: "small" | "medium";
  /** Fill the container's width (the name field grows, the version stays compact). */
  fullWidth?: boolean;
}) {
  const recipes = useRecipes(stage);
  const versions = useRecipeVersions(stage, value?.name ?? null);
  const names = (recipes.data ?? []).map((r) => r.name);
  const missing = value !== null && recipes.data !== undefined && !names.includes(value.name);

  return (
    <Stack direction="row" spacing={1} sx={fullWidth ? { width: "100%" } : undefined}>
      <TextField
        select
        size={size}
        label={label}
        value={value?.name ?? ""}
        onChange={(e) => onChange(e.target.value ? { name: e.target.value, version: "latest" } : null)}
        error={missing}
        helperText={
          missing
            ? "This recipe no longer exists"
            : recipes.data && recipes.data.length === 0
              ? `No ${stage} recipes yet`
              : undefined
        }
        sx={fullWidth ? { flex: 1, minWidth: 0 } : { minWidth: 220 }}
      >
        {allowNone && (
          <MenuItem value="">
            <em>{noneLabel}</em>
          </MenuItem>
        )}
        {missing && value && <MenuItem value={value.name}>{value.name}</MenuItem>}
        {names.map((name) => (
          <MenuItem key={name} value={name}>
            {name}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        size={size}
        label="Version"
        value={value?.version ?? "latest"}
        disabled={!value || missing}
        onChange={(e) => value && onChange({ name: value.name, version: e.target.value })}
        sx={fullWidth ? { width: 112, flexShrink: 0 } : { minWidth: 120 }}
      >
        <MenuItem value="latest">latest</MenuItem>
        {[...(versions.data ?? [])].reverse().map((v) => (
          <MenuItem key={v.version} value={String(v.version)}>
            v{v.version}
          </MenuItem>
        ))}
        {value && value.version !== "latest" && !versions.data?.some((v) => String(v.version) === value.version) && (
          <MenuItem value={value.version}>v{value.version}</MenuItem>
        )}
      </TextField>
    </Stack>
  );
}
