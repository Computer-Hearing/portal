import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AUTH_BASE_URL,
  AUTH_FLAG_KEY,
  clearLoggedIn,
  fetchMe,
  isLoggedIn,
  safeNextTarget,
  setLoggedIn,
  subscribeAuth,
} from './auth';

describe('auth', () => {
  beforeEach(() => {
    clearLoggedIn();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('stores the UI flag and notifies subscribers', () => {
    const listener = vi.fn();
    const unsubscribe = subscribeAuth(listener);

    expect(isLoggedIn()).toBe(false);
    setLoggedIn();
    expect(sessionStorage.getItem(AUTH_FLAG_KEY)).toBe('1');
    expect(isLoggedIn()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);

    setLoggedIn();
    expect(listener).toHaveBeenCalledTimes(1);

    clearLoggedIn();
    expect(isLoggedIn()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);

    unsubscribe();
    setLoggedIn();
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('normalizes next and leaves host validation to auth', () => {
    const { origin } = window.location;

    expect(safeNextTarget(`${origin}/tools?tab=ml#top`)).toBe('/tools?tab=ml#top');
    expect(safeNextTarget('/tools')).toBe('/tools');
    expect(safeNextTarget('https://admin.kuronami.fun/panel')).toBe('https://admin.kuronami.fun/panel');
    expect(safeNextTarget('javascript:alert(1)', '/fallback')).toBe('/fallback');
    expect(safeNextTarget(null)).toBe('/tools');
    expect(safeNextTarget('', '/home')).toBe('/home');
  });

  it('returns null for a session without a valid cookie', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      status: 401,
      ok: false,
      json: async () => null,
    });
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchMe()).resolves.toBeNull();
    expect(fetchMock).toHaveBeenCalledWith(
      `${AUTH_BASE_URL}/user/me`,
      expect.objectContaining({
        credentials: 'include',
        headers: { Accept: 'application/json' },
      }),
    );
  });

  it('returns the current user and rejects service errors', async () => {
    const user = {
      id: 1,
      login: 'admin',
      email: 'admin@example.com',
      full_name: 'Admin',
      role: 'admin',
      role_rank: 100,
    };
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({ status: 200, ok: true, json: async () => user })
      .mockResolvedValueOnce({ status: 500, ok: false, json: async () => null });
    vi.stubGlobal('fetch', fetchMock);

    await expect(fetchMe()).resolves.toEqual(user);
    await expect(fetchMe()).rejects.toThrow('auth /user/me: 500');
  });
});
