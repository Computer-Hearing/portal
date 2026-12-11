import { applyPortalData, type PortalData } from './portal';

const DEFAULT_PORTAL_DATA_URL =
  'https://storage.yandexcloud.net/computer-hearing/portal.json';

/**
 * В dev запрос идёт через Vite-прокси, чтобы не зависеть от CORS бакета.
 * В production браузер обращается к S3 напрямую.
 */
export const PORTAL_DATA_URL =
  import.meta.env.VITE_PORTAL_DATA_URL
  || (import.meta.env.DEV ? '/vendor/portal.json' : DEFAULT_PORTAL_DATA_URL);

/** Загружает сырой JSON. Проверка и нормализация выполняются в applyPortalData. */
export async function fetchRemotePortalData(url = PORTAL_DATA_URL): Promise<unknown> {
  const response = await fetch(url, {
    cache: 'no-cache',
    headers: { Accept: 'application/json' },
  });
  if (!response.ok) {
    throw new Error(`portal.json: HTTP ${response.status}`);
  }
  return response.json();
}

let loadPromise: Promise<PortalData | null> | null = null;

/**
 * Загружает удалённые данные один раз за жизнь страницы. Встроенный
 * portal.json уже отрисован к этому моменту; при любой ошибке остаётся он.
 */
export function loadRemotePortalData(): Promise<PortalData | null> {
  if (!loadPromise) {
    loadPromise = fetchRemotePortalData()
      .then((rawData) => applyPortalData(rawData))
      .catch((error: unknown) => {
        console.warn('portal.json: remote data unavailable, using bundled copy', error);
        return null;
      });
  }
  return loadPromise;
}
