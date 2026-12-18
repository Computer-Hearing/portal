import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AUTH_BASE_URL } from '@/lib/auth';
import {
  ADMIN_API_BASE_URL,
  ADMIN_TABS,
  AUTH_ADMIN_URL,
  PROXY_ADMIN_URL,
  loadAdminModule,
  resetAdminModules,
} from './adminModules';

describe('adminModules', () => {
  beforeEach(() => {
    resetAdminModules();
  });

  it('exposes two admin tabs on the shared auth API host', () => {
    expect(ADMIN_TABS.map((tab) => tab.id)).toEqual(['auth', 'proxy']);
    expect(ADMIN_TABS.map((tab) => tab.label)).toEqual([
      'Пользователи и аудит',
      'Прокси-маршруты',
    ]);
    expect(ADMIN_API_BASE_URL).toBe(AUTH_BASE_URL);
    expect(AUTH_ADMIN_URL).toContain('auth-admin');
    expect(PROXY_ADMIN_URL).toContain('proxy-admin');
  });

  it('imports a module once and caches the result', async () => {
    const module = { mount: vi.fn(), unmount: vi.fn() };
    const importer = vi.fn().mockResolvedValue(module);

    const [first, second] = await Promise.all([
      loadAdminModule('auth', importer),
      loadAdminModule('auth', importer),
    ]);

    expect(first).toBe(module);
    expect(second).toBe(module);
    expect(importer).toHaveBeenCalledTimes(1);
    expect(importer).toHaveBeenCalledWith(AUTH_ADMIN_URL);
  });

  it('rejects a module without mount/unmount and does not cache the failure', async () => {
    const valid = { mount: vi.fn(), unmount: vi.fn() };
    const importer = vi.fn()
      .mockResolvedValueOnce({ mount: vi.fn() })
      .mockResolvedValueOnce(valid);

    await expect(loadAdminModule('proxy', importer)).rejects.toThrow('mount/unmount');
    await expect(loadAdminModule('proxy', importer)).resolves.toBe(valid);
    expect(importer).toHaveBeenCalledTimes(2);
  });

  it('does not cache a rejected import', async () => {
    const valid = { mount: vi.fn(), unmount: vi.fn() };
    const importer = vi.fn()
      .mockRejectedValueOnce(new Error('network down'))
      .mockResolvedValueOnce(valid);

    await expect(loadAdminModule('auth', importer)).rejects.toThrow('network down');
    await expect(loadAdminModule('auth', importer)).resolves.toBe(valid);
    expect(importer).toHaveBeenCalledTimes(2);
  });
});
