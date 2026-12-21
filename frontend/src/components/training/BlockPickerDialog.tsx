import { Box, ButtonBase, Dialog, DialogContent, DialogTitle, IconButton, Stack, Typography } from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import type { TrainingSchema } from "../../types";
import { BLOCK_ROLES } from "./spec";

/** The usual chain, hinted at the top so a first-time user knows where to start. */
const TYPICAL_CHAIN = ["data", "project", "graph", "time", "view", "loss"];

/**
 * Choose which kind of training block to add: every kind GraFlex offers, as a card with its
 * description, grouped by role (Input, Combine, Process, Output, Objective). `allowed`
 * narrows the choice (e.g. only data/points from an input's "+").
 */
export default function BlockPickerDialog({
  open,
  schema,
  context,
  allowed,
  onPick,
  onClose,
}: {
  open: boolean;
  schema: TrainingSchema | undefined;
  /** Where the block goes, e.g. "after “project”" or "reading “demo”". */
  context?: string;
  allowed?: Set<string>;
  onPick: (kind: string) => void;
  onClose: () => void;
}) {
  const kinds = Object.keys(schema?.block_models ?? {});
  const describe = (kind: string): string => {
    const model = schema?.block_models[kind];
    const text = model ? schema?.training_schema.$defs?.[model]?.description : undefined;
    return typeof text === "string" ? text.split("\n\n")[0].replace(/\s+/g, " ") : "";
  };
  const roles = BLOCK_ROLES.map((role) => ({
    ...role,
    kinds: role.kinds.filter((k) => kinds.includes(k) && (!allowed || allowed.has(k))),
  })).filter((role) => role.kinds.length > 0);
  // A kind GraFlex offers that no role lists still shows up, so nothing is ever hidden.
  const listed = new Set(BLOCK_ROLES.flatMap((r) => r.kinds));
  const other = kinds.filter((k) => !listed.has(k) && (!allowed || allowed.has(k)));

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle sx={{ pr: 6 }}>
        Add a block{context ? ` ${context}` : ""}
        <IconButton aria-label="Close" onClick={onClose} sx={{ position: "absolute", right: 12, top: 12 }}>
          <CloseIcon />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        {!allowed && (
          <Typography variant="body2" sx={{ color: "text.secondary", mb: 2 }}>
            A typical forecast: {TYPICAL_CHAIN.join(" → ")}.
          </Typography>
        )}
        <Stack spacing={2.5}>
          {[...roles, ...(other.length ? [{ label: "Other", color: "#455a64", kinds: other, hint: "" }] : [])].map(
            (role) => (
              <Box key={role.label}>
                <Stack direction="row" spacing={1} sx={{ alignItems: "baseline", mb: 1 }}>
                  <Typography variant="overline" sx={{ color: role.color, fontWeight: 700, lineHeight: 1.5 }}>
                    {role.label}
                  </Typography>
                  {role.hint && (
                    <Typography variant="caption" sx={{ color: "text.secondary" }}>
                      {role.hint}
                    </Typography>
                  )}
                </Stack>
                <Box
                  sx={{ display: "grid", gap: 1.5, gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr", md: "1fr 1fr 1fr" } }}
                >
                  {role.kinds.map((kind) => (
                    <ButtonBase
                      key={kind}
                      onClick={() => onPick(kind)}
                      sx={{
                        display: "block",
                        textAlign: "left",
                        p: 1.5,
                        borderRadius: 2,
                        border: "1px solid",
                        borderColor: "divider",
                        borderLeft: `4px solid ${role.color}`,
                        transition: "box-shadow 0.15s, border-color 0.15s",
                        "&:hover, &.Mui-focusVisible": { boxShadow: 3, borderColor: role.color },
                      }}
                    >
                      <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                        {kind}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{
                          color: "text.secondary",
                          display: "-webkit-box",
                          WebkitLineClamp: 3,
                          WebkitBoxOrient: "vertical",
                          overflow: "hidden",
                        }}
                      >
                        {describe(kind)}
                      </Typography>
                    </ButtonBase>
                  ))}
                </Box>
              </Box>
            ),
          )}
        </Stack>
      </DialogContent>
    </Dialog>
  );
}
