import { invoke } from "@tauri-apps/api/core";

export interface AppError {
  code: string;
  message: string;
}

/**
 * Normalize anything thrown by `invoke` into the stable `{ code, message }` shape returned by Rust.
 * The UI translates by `code`; `message` is an English fallback for diagnostics.
 */
export function normalizeAppError(error: unknown): AppError {
  if (
    error !== null &&
    typeof error === "object" &&
    "code" in error &&
    "message" in error
  ) {
    const candidate = error as { code: unknown; message: unknown };
    if (
      typeof candidate.code === "string" &&
      typeof candidate.message === "string"
    ) {
      return { code: candidate.code, message: candidate.message };
    }
  }

  if (error instanceof Error) {
    return { code: "INTERNAL", message: error.message };
  }

  return { code: "INTERNAL", message: String(error) };
}

/** Typed wrapper around Tauri `invoke` with consistent error normalization. */
export async function ipc<T>(
  command: string,
  args?: Record<string, unknown>,
): Promise<T> {
  try {
    return await invoke<T>(command, args);
  } catch (error) {
    throw normalizeAppError(error);
  }
}

/** Map an unknown error to an i18n key (e.g. `errors.CONFLICT`). */
export function errorKey(error: unknown): string {
  return `errors.${normalizeAppError(error).code}`;
}
