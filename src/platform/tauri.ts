import { invoke } from '@tauri-apps/api/core';
import { documentDir, downloadDir, join } from '@tauri-apps/api/path';
import { save } from '@tauri-apps/plugin-dialog';
import { writeFile } from '@tauri-apps/plugin-fs';
import { FileSaveScopeError } from './fileSave';
import type { FileSaver, HapticsAdapter, HapticsKind, SecureStorageAdapter } from './types';

/**
 * Opens the save dialog inside a directory the app is allowed to write to.
 * The dialog can still navigate elsewhere; `writeFile` rejects those paths and
 * the saver turns that into clear, user-facing guidance.
 */
async function defaultSavePath(filename: string): Promise<string> {
  for (const directory of [downloadDir, documentDir]) {
    try {
      const base = await directory();
      if (base) return await join(base, filename);
    } catch {
      // Try the next permitted directory, then fall back to the bare name.
    }
  }
  return filename;
}

function isScopeError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /forbidden path|not allowed|scope|outside/i.test(message);
}

export class TauriFileSaver implements FileSaver {
  async saveFile(blob: Blob, filename: string): Promise<void> {
    const path = await save({
      defaultPath: await defaultSavePath(filename),
      filters: [{ name: 'JSON backup', extensions: ['json'] }],
    });
    if (!path) return;
    try {
      await writeFile(path, new Uint8Array(await new Response(blob).arrayBuffer()));
    } catch (error) {
      if (isScopeError(error)) throw new FileSaveScopeError();
      throw error;
    }
  }
}

export class TauriHaptics implements HapticsAdapter {
  private emit(kind: HapticsKind): void {
    void invoke('haptic', { kind });
  }

  tap(): void {
    this.emit('tap');
  }

  select(): void {
    this.emit('select');
  }

  success(): void {
    this.emit('success');
  }

  warning(): void {
    this.emit('warning');
  }

  error(): void {
    this.emit('error');
  }

  impact(): void {
    this.emit('impact');
  }
}

/**
 * macOS Keychain-backed secret storage. The Rust side owns the keyring entry;
 * this adapter only forwards get/set/remove calls.
 */
export const tauriSecureStorage: SecureStorageAdapter = {
  async getItem(key: string): Promise<string | null> {
    return (await invoke<string | null>('secure_storage_get', { key })) ?? null;
  },
  async setItem(key: string, value: string): Promise<void> {
    await invoke('secure_storage_set', { key, value });
  },
  async removeItem(key: string): Promise<void> {
    await invoke('secure_storage_remove', { key });
  },
};

export const tauriFileSaver = new TauriFileSaver();
export const tauriHaptics = new TauriHaptics();
