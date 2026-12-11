import { afterEach, describe, expect, it, vi } from 'vitest';
import rawPortal from './portal.json';
import { fetchRemotePortalData, PORTAL_DATA_URL } from './portalRemote';

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('remote portal data', () => {
  it('fetches raw JSON without using the browser cache', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => rawPortal,
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchRemotePortalData()).resolves.toEqual(rawPortal);
    expect(fetchMock).toHaveBeenCalledWith(PORTAL_DATA_URL, {
      cache: 'no-cache',
      headers: { Accept: 'application/json' },
    });
  });

  it('reports HTTP errors so the bundled data stays active', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 503,
      json: async () => null,
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchRemotePortalData()).rejects.toThrow('HTTP 503');
  });

  it('propagates malformed JSON errors', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => {
        throw new SyntaxError('bad json');
      },
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchRemotePortalData()).rejects.toThrow('bad json');
  });
});

describe('loadRemotePortalData', () => {
  it('applies a valid remote payload once', async () => {
    vi.resetModules();
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => rawPortal,
    });
    vi.stubGlobal('fetch', fetchMock);

    const { loadRemotePortalData } = await import('./portalRemote');
    const { getPortalData } = await import('./portal');

    const [first, second] = await Promise.all([
      loadRemotePortalData(),
      loadRemotePortalData(),
    ]);

    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(first?.name).toBe(rawPortal.name);
    expect(second).toBe(first);
    expect(getPortalData().name).toBe(rawPortal.name);
  });

  it('keeps bundled data when remote data fails validation', async () => {
    vi.resetModules();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ schemaVersion: 1 }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { loadRemotePortalData } = await import('./portalRemote');
    const { getPortalData } = await import('./portal');
    const bundled = getPortalData();

    await expect(loadRemotePortalData()).resolves.toBeNull();
    expect(getPortalData()).toBe(bundled);
    expect(warn).toHaveBeenCalled();
  });
});
