import { useEffect, useState } from "react";
import type { RecipeRef } from "../types";

/** A `RecipeRef | null` kept in localStorage under `key`, so a preview choice survives reloads. */
export function useStoredRecipeRef(key: string): [RecipeRef | null, (next: RecipeRef | null) => void] {
  const [value, setValue] = useState<RecipeRef | null>(() => {
    try {
      const raw = localStorage.getItem(key);
      return raw ? (JSON.parse(raw) as RecipeRef) : null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  }, [key, value]);
  return [value, setValue];
}
