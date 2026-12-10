import { useEffect, useState } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useDocumentTitle } from '@/lib/hooks';
import {
  clearLoggedIn, fetchMe, logoutAndReturn, setLoggedIn, type AuthUser,
} from '@/lib/auth';
import { Button, SectionHeader, Spinner } from '@/ui/ui';
import ui from '@/ui/ui.module.css';
import styles from './account.module.css';

type Status = 'loading' | 'ready' | 'denied' | 'error';

const ROLE_LABELS: Record<string, string> = {
  user: 'Пользователь',
  admin: 'Администратор',
  superadmin: 'Суперадминистратор',
};

function roleLabel(role: string): string {
  return ROLE_LABELS[role] ?? role;
}

/**
 * Данные текущей сессии. Страница сама делает /user/me и одновременно
 * служит защитой: без валидной сессии уходим на /login.
 */
export function AccountPage() {
  const [status, setStatus] = useState<Status>('loading');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loggingOut, setLoggingOut] = useState(false);
  useDocumentTitle('Аккаунт — Компьютерный слух');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    setStatus('loading');
    setError('');
    fetchMe(controller.signal)
      .then((me) => {
        if (!active) return;
        if (!me) {
          clearLoggedIn();
          setStatus('denied');
          return;
        }
        setLoggedIn();
        setUser(me);
        setStatus('ready');
      })
      .catch((loadError: unknown) => {
        if (!active || controller.signal.aborted) return;
        console.error('Failed to load account', loadError);
        setError(loadError instanceof Error ? loadError.message : String(loadError));
        setStatus('error');
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [attempt]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    await logoutAndReturn();
  }

  if (status === 'denied') {
    return <Navigate to="/login?next=%2Faccount" replace />;
  }

  return (
    <section className={ui.page}>
      <SectionHeader
        as="h1"
        title="Аккаунт"
        lead="Данные текущей сессии из auth-сервиса."
      />

      {status === 'loading' ? (
        <div className={styles.state} role="status">
          <Spinner />
          <p>Загружаем профиль…</p>
        </div>
      ) : null}

      {status === 'error' ? (
        <div className={styles.state} role="alert">
          <p>Не удалось загрузить данные аккаунта.</p>
          {error ? <code>{error}</code> : null}
          <div className={styles.stateActions}>
            <Button onClick={() => setAttempt((value) => value + 1)}>Повторить</Button>
            <Link className={styles.link} to="/login?next=%2Faccount">Перейти ко входу</Link>
          </div>
        </div>
      ) : null}

      {status === 'ready' && user ? (
        <>
          <dl className={styles.card}>
            <div className={styles.row}>
              <dt>Имя</dt>
              <dd>{user.full_name || user.login || '—'}</dd>
            </div>
            <div className={styles.row}>
              <dt>Логин</dt>
              <dd><code>{user.login || '—'}</code></dd>
            </div>
            <div className={styles.row}>
              <dt>Email</dt>
              <dd>
                {user.email
                  ? <a className={ui.link} href={`mailto:${user.email}`}>{user.email}</a>
                  : '—'}
              </dd>
            </div>
            <div className={styles.row}>
              <dt>Роль</dt>
              <dd><span className={styles.role} title={user.role}>{roleLabel(user.role)}</span></dd>
            </div>
            <div className={styles.row}>
              <dt>ID</dt>
              <dd><code>{user.id}</code></dd>
            </div>
          </dl>
          <div className={styles.actions}>
            <Button onClick={handleLogout} disabled={loggingOut}>
              {loggingOut ? 'Выходим…' : 'Выйти'}
            </Button>
          </div>
        </>
      ) : null}
    </section>
  );
}
