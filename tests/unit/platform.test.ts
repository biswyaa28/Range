import { beforeEach, describe, expect, it, vi } from 'vitest';

const save = vi.fn();
const writeFile = vi.fn();
const invoke = vi.fn();
const downloadDir = vi.fn();
const documentDir = vi.fn();
const join = vi.fn(async (base: string, name: string) => `${base}/${name}`);

vi.mock('@tauri-apps/plugin-dialog', () => ({ save }));
vi.mock('@tauri-apps/plugin-fs', () => ({ writeFile }));
vi.mock('@tauri-apps/api/core', () => ({ invoke }));
vi.mock('@tauri-apps/api/path', () => ({ downloadDir, documentDir, join }));

describe('Tauri platform adapters', () => {
  beforeEach(() => {
    save.mockReset();
    writeFile.mockReset();
    invoke.mockReset();
    downloadDir.mockReset();
    documentDir.mockReset();
    downloadDir.mockResolvedValue('/Users/test/Downloads');
    documentDir.mockResolvedValue('/Users/test/Documents');
  });

  it('defaults the save dialog to Downloads inside the fs scope', async () => {
    save.mockResolvedValue('/Users/test/Downloads/personal-os-2026-11-08.json');
    const { TauriFileSaver } = await import('@/platform/tauri');
    const blob = new Blob(['{"ok":true}'], { type: 'application/json' });

    await new TauriFileSaver().saveFile(blob, 'personal-os-2026-11-08.json');

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        defaultPath: '/Users/test/Downloads/personal-os-2026-11-08.json',
        filters: [{ name: 'JSON backup', extensions: ['json'] }],
      }),
    );
    expect(writeFile).toHaveBeenCalledWith(
      '/Users/test/Downloads/personal-os-2026-11-08.json',
      expect.any(Uint8Array),
    );
  });

  it('falls back to Documents when Downloads is unavailable', async () => {
    downloadDir.mockRejectedValue(new Error('no downloads'));
    save.mockResolvedValue('/Users/test/Documents/personal-os-2026-11-08.json');
    const { TauriFileSaver } = await import('@/platform/tauri');

    await new TauriFileSaver().saveFile(
      new Blob(['{"ok":true}'], { type: 'application/json' }),
      'personal-os-2026-11-08.json',
    );

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({
        defaultPath: '/Users/test/Documents/personal-os-2026-11-08.json',
      }),
    );
  });

  it('explains the allowed folders when fs scope rejects a path', async () => {
    save.mockResolvedValue('/Users/test/Elsewhere/backup.json');
    writeFile.mockRejectedValue(new Error('forbidden path: outside scope'));
    const { TauriFileSaver } = await import('@/platform/tauri');

    await expect(
      new TauriFileSaver().saveFile(
        new Blob(['{"ok":true}'], { type: 'application/json' }),
        'backup.json',
      ),
    ).rejects.toThrow(/Downloads, Documents, or Desktop/);
  });

  it('selects the native platform when Tauri internals are present', async () => {
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {},
    });
    Object.defineProperty(window.navigator, 'userAgent', {
      configurable: true,
      value: 'Macintosh',
    });

    const platform = await import('@/platform');
    await platform.initializePlatform();

    expect(platform.isNative()).toBe(true);
    expect(platform.platformName).toBe('macos');
  });

  it('reports windows for a Tauri app on Windows', async () => {
    // Fresh module state: the previous test already flipped `native` to true.
    vi.resetModules();
    Object.defineProperty(window, '__TAURI_INTERNALS__', {
      configurable: true,
      value: {},
    });
    Object.defineProperty(window.navigator, 'userAgent', {
      configurable: true,
      value: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
    });

    const platform = await import('@/platform');
    await platform.initializePlatform();

    expect(platform.isNative()).toBe(true);
    expect(platform.platformName).toBe('windows');
  });
});
