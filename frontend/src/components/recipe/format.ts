/** Render a cell value compactly: numbers rounded, null as a dash, objects as JSON. */
export function formatCell(value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "number") {
    return Number.isInteger(value) ? String(value) : value.toFixed(3);
  }
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
}

/**
 * The most useful message from a failed API call: the backend's ProblemDetail `detail`
 * (which carries GraFlex's own reason), else the error's message, else `fallback`.
 */
export function errorMessage(error: unknown, fallback: string): string {
  const detail = (error as { response?: { data?: { detail?: unknown } } })?.response?.data?.detail;
  if (typeof detail === "string" && detail.trim()) return detail;
  return fallback;
}
