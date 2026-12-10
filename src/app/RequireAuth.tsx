import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
import {
  clearLoggedIn, fetchMe, isLoggedIn, setLoggedIn,
} from '@/lib/auth';
import { Button, Spinner } from '@/ui/ui';
import styles from './app.module.css';

type Status = 'checking' | 'allowed' | 'denied' | 'error';

/**
 * Пропускает только вошедших пользователей.
 *
 * UI-флаг из sessionStorage даёт мгновенный ответ, но сессию всё равно
 * проверяем через /user/me: кука HttpOnly и могла истечь. Роль не проверяем —
 * это делает auth-proxy на своих маршрутах.
 */
export function RequireAuth() {
  const location = useLocation();
  const [status, setStatus] = useState<Status>(() => (isLoggedIn() ? 'allowed' : 'checking'));
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    if (isLoggedIn()) {
      // Уже пустили по флагу, но фоном проверяем, что сессия ещё жива.
      fetchMe(controller.signal)
        .then((user) => {
          if (!active) return;
          if (user) {
            setLoggedIn();
          } else {
            clearLoggedIn();
            setStatus('denied');
          }
        })
        .catch((error: unknown) => {
          if (!active || controller.signal.aborted) return;
          // Auth-сервис недоступен: не выкидываем из уже открытой панели,
          // рабочие запросы всё равно упрутся в auth-proxy.
          console.error('Failed to verify auth session', error);
        });

      return () => {
        active = false;
        controller.abort();
      };
    }

    setStatus('checking');
    fetchMe(controller.signal)
      .then((user) => {
        if (!active) return;
        if (user) {
          setLoggedIn();
          setStatus('allowed');
        } else {
          clearLoggedIn();
          setStatus('denied');
        }
      })
      .catch((error: unknown) => {
        if (!active || controller.signal.aborted) return;
        console.error('Failed to verify auth session', error);
        setStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  const next = encodeURIComponent(`${location.pathname}${location.search}`);

  if (status === 'denied') {
    return <Navigate to={`/login?next=${next}`} replace />;
  }

  if (status === 'error') {
    return (
      <div className={styles.authGate} role="alert">
        <p>Не удалось проверить вход. Сервис авторизации недоступен.</p>
        <Button onClick={() => setAttempt((value) => value + 1)}>Повторить</Button>
        <Link to={`/login?next=${next}`}>Перейти ко входу</Link>
      </div>
    );
  }

  if (status === 'checking') {
    return (
      <div className={styles.authGate} role="status">
        <Spinner />
        <span>Проверяем вход…</span>
      </div>
    );
  }

  return <Outlet />;
}
