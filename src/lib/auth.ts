// Авторизация портала: внешний бандл формы входа и проверка сессии.
//
// Бандл auth-login.js — отдельный сервис (auth-proxy). Он рисует форму и
// работает с HttpOnly-кукой sid. На портале хранится только UI-флаг в
// sessionStorage: он не заменяет проверку сессии, а лишь избавляет от лишнего
// запроса /user/me при переходах внутри вкладки.

export const AUTH_FLAG_KEY = 'portal.auth';

// В dev бандл идёт через Vite-proxy (см. vite.config.ts): у S3 CORS открыт
// только для www.kuronami.fun. В production грузим файл прямо из хранилища.
export const AUTH_LOGIN_URL =
  import.meta.env.VITE_AUTH_LOGIN_URL
  || (import.meta.env.DEV
    ? '/vendor/auth-login.js'
    : 'https://storage.yandexcloud.net/computer-hearing/auth-login/auth-login.js');

export const AUTH_BASE_URL = (
  import.meta.env.VITE_AUTH_BASE_URL || 'https://auth.kuronami.fun'
).replace(/\/+$/, '');

export interface AuthUser {
  id: number;
  login: string;
  email: string;
  full_name: string;
  role: string;
  role_rank: number;
}

export interface AuthLoginResult {
  user: AuthUser;
  redirect_to: string;
}

export interface AuthLoginOptions {
  authBaseUrl: string;
  next?: string;
  onSuccess?: (result: AuthLoginResult) => void;
}

export interface AuthLoginModule {
  mount(target: HTMLElement, options: AuthLoginOptions): void;
  unmount(): void;
  logout(authBaseUrl: string): Promise<void>;
}

const AUTH_EVENT = 'portal-auth-change';

let modulePromise: Promise<AuthLoginModule> | null = null;

/** Загружает бандл формы входа один раз на вкладку. */
export function loadAuthLogin(): Promise<AuthLoginModule> {
  if (!modulePromise) {
    modulePromise = import(/* @vite-ignore */ AUTH_LOGIN_URL)
      .then((module) => module as AuthLoginModule)
      .catch((error: unknown) => {
        // Не кешируем ошибку: при повторном открытии формы сеть может ожить.
        modulePromise = null;
        throw error;
      });
  }
  return modulePromise;
}

function notifyAuthChange(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(AUTH_EVENT));
  }
}

/** Подписка на изменение UI-флага входа. */
export function subscribeAuth(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(AUTH_EVENT, onChange);
  return () => window.removeEventListener(AUTH_EVENT, onChange);
}

export function isLoggedIn(): boolean {
  try {
    return sessionStorage.getItem(AUTH_FLAG_KEY) === '1';
  } catch {
    return false;
  }
}

export function setLoggedIn(): void {
  try {
    if (sessionStorage.getItem(AUTH_FLAG_KEY) !== '1') {
      sessionStorage.setItem(AUTH_FLAG_KEY, '1');
      notifyAuthChange();
    }
  } catch {
    // Приватный режим может запрещать sessionStorage — тогда работаем без флага.
  }
}

export function clearLoggedIn(): void {
  try {
    if (sessionStorage.getItem(AUTH_FLAG_KEY) !== null) {
      sessionStorage.removeItem(AUTH_FLAG_KEY);
      notifyAuthChange();
    }
  } catch {
    // см. setLoggedIn
  }
}

/**
 * Нормализует ?next=.
 *
 * Ссылка на свой origin превращается в путь. Абсолютный http(s)-адрес
 * (например, админка на поддомене) отдаётся auth-сервису как есть: список
 * разрешённых хостов проверяет он сам через ALLOWED_REDIRECT_HOSTS.
 * Остальные схемы отбрасываются.
 */
export function safeNextTarget(raw: string | null, fallback = '/tools'): string {
  if (!raw) return fallback;
  try {
    const url = new URL(raw, window.location.origin);
    if (url.origin === window.location.origin) {
      return `${url.pathname}${url.search}${url.hash}`;
    }
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return url.toString();
    }
    return fallback;
  } catch {
    return fallback;
  }
}

/** GET /user/me: null — сессии нет, объект — пользователь. */
export async function fetchMe(signal?: AbortSignal): Promise<AuthUser | null> {
  const response = await fetch(`${AUTH_BASE_URL}/user/me`, {
    credentials: 'include',
    headers: { Accept: 'application/json' },
    signal,
  });

  if (response.status === 401) return null;
  if (!response.ok) {
    throw new Error(`auth /user/me: ${response.status}`);
  }

  return (await response.json()) as AuthUser;
}

/** Завершает сессию на auth-сервисе и снимает UI-флаг. */
export async function logout(): Promise<void> {
  try {
    const module = await loadAuthLogin();
    await module.logout(AUTH_BASE_URL);
  } finally {
    clearLoggedIn();
  }
}
