import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminBlock } from './AdminBlock';

const mocks = vi.hoisted(() => ({
  loadAdminModule: vi.fn(),
  tabs: [
    { id: 'auth' as const, label: 'Пользователи и аудит', url: '/auth-admin.js' },
    { id: 'proxy' as const, label: 'Прокси-маршруты', url: '/proxy-admin.js' },
  ],
  apiBaseUrl: 'https://auth.example.test',
}));

vi.mock('./adminModules', () => ({
  ADMIN_TABS: mocks.tabs,
  ADMIN_API_BASE_URL: mocks.apiBaseUrl,
  loadAdminModule: mocks.loadAdminModule,
}));

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function makeAdminModule() {
  return { mount: vi.fn(), unmount: vi.fn() };
}

let container: HTMLDivElement;
let root: Root | null;
let authModule: ReturnType<typeof makeAdminModule>;
let proxyModule: ReturnType<typeof makeAdminModule>;

function toggleButton(): HTMLButtonElement {
  return container.querySelector<HTMLButtonElement>('button[aria-controls="admin-workspace"]')!;
}

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

async function openBlock() {
  await act(async () => {
    toggleButton().click();
  });
  await flush();
}

beforeEach(async () => {
  authModule = makeAdminModule();
  proxyModule = makeAdminModule();
  mocks.loadAdminModule.mockReset();
  mocks.loadAdminModule.mockImplementation((id: string) =>
    Promise.resolve(id === 'auth' ? authModule : proxyModule),
  );

  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
  await act(async () => {
    root?.render(<AdminBlock />);
  });
});

afterEach(async () => {
  if (root) {
    const currentRoot = root;
    root = null;
    await act(async () => {
      currentRoot.unmount();
    });
  }
  container.remove();
  vi.restoreAllMocks();
});

describe('AdminBlock', () => {
  it('starts collapsed and does not load admin bundles until opened', () => {
    expect(toggleButton().textContent).toBe('Открыть');
    expect(toggleButton().getAttribute('aria-expanded')).toBe('false');
    expect(container.querySelector('[role="tablist"]')).toBeNull();
    expect(mocks.loadAdminModule).not.toHaveBeenCalled();
  });

  it('mounts tabs lazily, keeps inactive tabs mounted and unmounts them on collapse', async () => {
    await openBlock();

    expect(toggleButton().textContent).toBe('Свернуть');
    expect(toggleButton().getAttribute('aria-expanded')).toBe('true');
    expect(container.querySelectorAll('[role="tab"]')).toHaveLength(2);
    expect(mocks.loadAdminModule).toHaveBeenCalledTimes(1);
    expect(mocks.loadAdminModule).toHaveBeenCalledWith('auth');
    expect(authModule.mount).toHaveBeenCalledTimes(1);
    expect(authModule.mount.mock.calls[0][0]).toBeInstanceOf(HTMLElement);
    expect(authModule.mount.mock.calls[0][1]).toEqual({ apiBaseUrl: mocks.apiBaseUrl });
    expect(proxyModule.mount).not.toHaveBeenCalled();
    expect(container.querySelector('#admin-panel-auth')?.hasAttribute('hidden')).toBe(false);

    const proxyTab = container.querySelector<HTMLButtonElement>('#admin-tab-proxy')!;
    await act(async () => {
      proxyTab.click();
    });
    await flush();

    expect(mocks.loadAdminModule).toHaveBeenCalledTimes(2);
    expect(mocks.loadAdminModule).toHaveBeenLastCalledWith('proxy');
    expect(proxyModule.mount).toHaveBeenCalledTimes(1);
    expect(container.querySelector('#admin-panel-auth')?.hasAttribute('hidden')).toBe(true);
    expect(container.querySelector('#admin-panel-proxy')?.hasAttribute('hidden')).toBe(false);
    expect(authModule.unmount).not.toHaveBeenCalled();

    const authTab = container.querySelector<HTMLButtonElement>('#admin-tab-auth')!;
    await act(async () => {
      authTab.click();
    });

    expect(mocks.loadAdminModule).toHaveBeenCalledTimes(2);
    expect(authModule.mount).toHaveBeenCalledTimes(1);
    expect(container.querySelector('#admin-panel-auth')?.hasAttribute('hidden')).toBe(false);

    await act(async () => {
      toggleButton().click();
    });

    expect(authModule.unmount).toHaveBeenCalledTimes(1);
    expect(proxyModule.unmount).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="tablist"]')).toBeNull();
  });

  it('switches tabs with the keyboard', async () => {
    await openBlock();

    const authTab = container.querySelector<HTMLButtonElement>('#admin-tab-auth')!;
    authTab.focus();
    await act(async () => {
      authTab.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }));
    });
    await flush();

    const proxyTab = container.querySelector<HTMLButtonElement>('#admin-tab-proxy')!;
    expect(proxyTab.getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(proxyTab);
    expect(proxyModule.mount).toHaveBeenCalledTimes(1);
  });

  it('shows a load error and retries on demand', async () => {
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
    mocks.loadAdminModule.mockRejectedValueOnce(new Error('network down'));

    await openBlock();

    const alert = container.querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Не удалось загрузить админку');
    expect(alert?.textContent).toContain('/auth-admin.js');
    expect(authModule.mount).not.toHaveBeenCalled();

    const retry = [...container.querySelectorAll('button')]
      .find((button) => button.textContent === 'Повторить');
    expect(retry).toBeTruthy();

    await act(async () => {
      retry!.click();
    });
    await flush();

    expect(authModule.mount).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[role="alert"]')).toBeNull();
    expect(errorSpy).toHaveBeenCalled();
  });

  it('unmounts a mounted admin when the block leaves the page', async () => {
    await openBlock();
    expect(authModule.mount).toHaveBeenCalledTimes(1);

    const currentRoot = root!;
    root = null;
    await act(async () => {
      currentRoot.unmount();
    });

    expect(authModule.unmount).toHaveBeenCalledTimes(1);
  });
});
