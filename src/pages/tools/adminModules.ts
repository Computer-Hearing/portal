// Админки auth-proxy собираются отдельно в ES-модули и раздаются из S3.
// Портал загружает их по требованию, без пересборки: обновили бандл в
// хранилище — после перезагрузки страницы открылась новая версия.

export const AUTH_ADMIN_URL =
  import.meta.env.VITE_AUTH_ADMIN_URL
  || (import.meta.env.DEV
    ? '/vendor/auth-admin.js'
    : 'https://storage.yandexcloud.net/computer-hearing/auth-admin/auth-admin.js');

export const PROXY_ADMIN_URL =
  import.meta.env.VITE_PROXY_ADMIN_URL
  || (import.meta.env.DEV
    ? '/vendor/proxy-admin.js'
    : 'https://storage.yandexcloud.net/computer-hearing/proxy-admin/proxy-admin.js');

// Admin API auth-proxy обслуживает оба сервиса на отдельном admin-хосте:
// /auth.v1.AdminService/* и /proxy.v1.AdminService/*.
export const ADMIN_API_BASE_URL = (
  import.meta.env.VITE_ADMIN_API_URL || 'https://admin.kuronami.fun'
).replace(/\/+$/, '');

export type AdminId = 'auth' | 'proxy';

export interface AdminTab {
  id: AdminId;
  label: string;
  url: string;
}

export const ADMIN_TABS: readonly AdminTab[] = [
  {
    id: 'auth',
    label: 'Пользователи и аудит',
    url: AUTH_ADMIN_URL,
  },
  {
    id: 'proxy',
    label: 'Прокси-маршруты',
    url: PROXY_ADMIN_URL,
  },
];

export interface AdminModule {
  mount(target: HTMLElement, options: { apiBaseUrl: string }): void;
  unmount(): void;
}

type AdminImporter = (url: string) => Promise<unknown>;

const modulePromises = new Map<AdminId, Promise<AdminModule>>();

function isAdminModule(value: unknown): value is AdminModule {
  if (!value || typeof value !== 'object') return false;
  const candidate = value as Partial<AdminModule>;
  return typeof candidate.mount === 'function' && typeof candidate.unmount === 'function';
}

function getAdminTab(id: AdminId): AdminTab {
  const tab = ADMIN_TABS.find((item) => item.id === id);
  if (!tab) throw new Error(`Unknown admin module: ${id}`);
  return tab;
}

/**
 * Загружает бандл админки один раз на вкладку.
 * При ошибке импорта кеш сбрасывается, чтобы кнопка «Повторить» могла
 * запросить файл заново.
 */
export function loadAdminModule(
  id: AdminId,
  importer: AdminImporter = (url) => import(/* @vite-ignore */ url) as Promise<unknown>,
): Promise<AdminModule> {
  const cached = modulePromises.get(id);
  if (cached) return cached;

  const tab = getAdminTab(id);
  const promise = Promise.resolve()
    .then(() => importer(tab.url))
    .then((loaded) => {
      if (!isAdminModule(loaded)) {
        throw new Error(`admin module "${id}" does not export mount/unmount`);
      }
      return loaded;
    });

  modulePromises.set(id, promise);
  promise.catch(() => {
    if (modulePromises.get(id) === promise) {
      modulePromises.delete(id);
    }
  });

  return promise;
}

/** Сбрасывает кеш импортов (для тестов). */
export function resetAdminModules(): void {
  modulePromises.clear();
}
