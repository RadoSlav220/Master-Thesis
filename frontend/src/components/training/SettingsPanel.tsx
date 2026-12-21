import { Box, Card, CardContent, Grid, Typography } from "@mui/material";
import type { JsonSchema, TrainingSchema } from "../../types";
import SchemaFields from "../forms/SchemaFields";
import ComponentPicker from "./ComponentPicker";

/**
 * The training stage's settings besides the block network — the model's size and dropout,
 * the optimisation (optimiser, schedule, regularisers, ... chosen from GraFlex's catalog), and
 * how rows are split into train/validation/test — each a form generated from GraFlex's schema.
 */
export default function SettingsPanel({
  schema,
  model,
  optimisation,
  split,
  onModel,
  onOptimisation,
  onSplit,
}: {
  schema: TrainingSchema;
  model: Record<string, unknown>;
  optimisation: Record<string, unknown>;
  split: Record<string, unknown>;
  onModel: (next: Record<string, unknown>) => void;
  onOptimisation: (next: Record<string, unknown>) => void;
  onSplit: (next: Record<string, unknown>) => void;
}) {
  const defs = schema.training_schema.$defs ?? {};
  const optimisationFields = new Map(
    schema.component_fields.filter((f) => f.model === "OptimisationConfig" && f.field).map((f) => [f.field as string, f]),
  );
  return (
    <Box sx={{ p: 3, overflowY: "auto", height: "100%" }}>
      <Grid container spacing={2}>
        <Grid size={{ xs: 12, lg: 4 }}>
          <Section title="Model" schema={defs.ModelConfig}>
            <SchemaFields schema={defs.ModelConfig ?? {}} defs={defs} value={model} onChange={onModel} />
          </Section>
          <Box sx={{ mt: 2 }}>
            <Section title="Split" schema={schema.split_schema}>
              <SchemaFields
                schema={schema.split_schema}
                defs={schema.split_schema.$defs}
                value={split}
                onChange={onSplit}
              />
            </Section>
          </Box>
        </Grid>
        <Grid size={{ xs: 12, lg: 8 }}>
          <Section title="Optimisation" schema={defs.OptimisationConfig}>
            <SchemaFields
              schema={defs.OptimisationConfig ?? {}}
              defs={defs}
              value={optimisation}
              onChange={onOptimisation}
              exclude={["checkpoint"]}
              renderField={(field, current, set, label) => {
                const spec = optimisationFields.get(field);
                if (!spec) return undefined;
                return (
                  <ComponentPicker
                    label={label}
                    spec={spec}
                    components={schema.components[spec.registry] ?? []}
                    value={current}
                    onChange={set}
                  />
                );
              }}
            />
          </Section>
        </Grid>
      </Grid>
    </Box>
  );
}

function Section({ title, schema, children }: { title: string; schema?: JsonSchema; children: React.ReactNode }) {
  return (
    <Card variant="outlined">
      <CardContent>
        <Typography variant="subtitle1" sx={{ fontWeight: 600 }}>
          {title}
        </Typography>
        {typeof schema?.description === "string" && (
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 1, whiteSpace: "pre-line" }}>
            {schema.description.split("\n\n")[0]}
          </Typography>
        )}
        {children}
      </CardContent>
    </Card>
  );
}
