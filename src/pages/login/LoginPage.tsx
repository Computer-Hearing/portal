import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useDocumentTitle } from '@/lib/hooks';
import {
  AUTH_BASE_URL, AUTH_LOGIN_URL, loadAuthLogin, safeNextTarget, setLoggedIn,
} from '@/lib/auth';
import { Spinner } from '@/ui/ui';
import styles from './login.module.css';

type Status = 'loading' | 'ready' | 'error';

/**
 * Отдельная страница входа вне Layout: бандл auth-login.js приносит свои
 * светлые стили, поэтому в тёмную оболочку портала его не встраиваем.
 */
export function LoginPage() {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [error, setError] = useState('');
  useDocumentTitle('Вход — Компьютерный слух');

  useEffect(() => { window.scrollTo(0, 0); }, []);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const next = safeNextTarget(new URLSearchParams(window.location.search).get('next'));
    let cancelled = false;
    let unmount: (() => void) | undefined;

    loadAuthLogin()
      .then((module) => {
        if (cancelled) return;
        module.mount(host, {
          authBaseUrl: AUTH_BASE_URL,
          next,
          onSuccess: (result) => {
            setLoggedIn();
            window.location.replace(result.redirect_to || '/tools');
          },
        });
        unmount = () => module.unmount();
        setStatus('ready');
      })
      .catch((loadError: unknown) => {
        if (cancelled) return;
        console.error('Failed to load auth login module', loadError);
        setError(loadError instanceof Error ? loadError.message : String(loadError));
        setStatus('error');
      });

    return () => {
      cancelled = true;
      unmount?.();
    };
  }, []);

  return (
    <main className={styles.page}>
      <div className={styles.topbar}>
        <Link className={styles.back} to="/">← На главную</Link>
      </div>
      <div className={styles.body}>
        {status !== 'ready' ? (
          <div className={styles.status} role={status === 'error' ? 'alert' : 'status'}>
            {status === 'loading' ? (
              <>
                <Spinner />
                <p>Загружаем форму входа…</p>
              </>
            ) : (
              <>
                <p>Не удалось загрузить форму входа.</p>
                <code>{AUTH_LOGIN_URL}</code>
                {error ? <p className={styles.error}>{error}</p> : null}
              </>
            )}
          </div>
        ) : null}
        <div ref={hostRef} className={styles.host} />
      </div>
    </main>
  );
}
