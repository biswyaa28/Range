/**
 * Shared copy for desktop saves rejected by the Tauri `fs:scope`. Keeping the
 * message here lets every export path show the same actionable guidance
 * without importing the Tauri adapters into the web bundle.
 */
export const FILE_SAVE_SCOPE_MESSAGE =
  'That folder is outside the app’s save locations. Save inside Downloads, Documents, or Desktop.';

export class FileSaveScopeError extends Error {
  constructor() {
    super(FILE_SAVE_SCOPE_MESSAGE);
    this.name = 'FileSaveScopeError';
  }
}

/** Returns the scope guidance for a scope rejection, otherwise the caller's copy. */
export function fileSaveErrorCopy(error: unknown, fallback: string): string {
  return error instanceof FileSaveScopeError ? error.message : fallback;
}
