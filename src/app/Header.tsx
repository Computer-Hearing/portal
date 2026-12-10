import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import {
  isLoggedIn, logout as authLogout, subscribeAuth,
} from '@/lib/auth';
import { cn } from '@/ui/ui';
import styles from './app.module.css';

// Разделы портала в меню «Разделы»
const NAV_ITEMS = [
  { to: '/', label: 'Главная' },
  { to: '/tools', label: 'Инструменты' },
  { to: '/inference', label: 'Инференс' },
  { to: '/info', label: 'Информация' },
  { to: '/models', label: 'Модели' },
];

export function Header() {
  const [open, setOpen] = useState(false);
  const [authed, setAuthed] = useState(isLoggedIn);
  const [loggingOut, setLoggingOut] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const { pathname, search } = useLocation();

  useEffect(() => { setOpen(false); }, [pathname]);

  useEffect(() => subscribeAuth(() => setAuthed(isLoggedIn())), []);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (!open) {
      dialog.close();
      return;
    }
    dialog.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  async function handleLogout() {
    if (loggingOut) return;
    setLoggingOut(true);
    try {
      await authLogout();
    } catch (error) {
      console.error('Failed to log out', error);
    } finally {
      window.location.assign('/login');
    }
  }

  const loginNext = encodeURIComponent(`${pathname}${search}`);

  return (
    <>
      <button type="button" className={styles.menuToggle} aria-expanded={open}
        aria-haspopup="dialog" aria-controls="portal-navigation" onClick={() => setOpen(true)}>
        <span>Разделы</span>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M4 7h16M9 12h11M4 17h16" />
        </svg>
      </button>
      <dialog ref={dialogRef} id="portal-navigation" className={styles.header}
        aria-labelledby="navigation-title" onClose={() => setOpen(false)}
        onCancel={(event) => { event.preventDefault(); setOpen(false); }}
        onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
        <div className={styles.panelContent}>
          <div className={styles.panelTop}>
            <span className={styles.railCaption}>ПОРТАЛ / ADS</span>
            <button type="button" className={styles.closeButton} aria-label="Закрыть меню" onClick={() => setOpen(false)}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18" /></svg>
            </button>
          </div>
          <h2 id="navigation-title" className={styles.panelTitle}>Разделы проекта</h2>
          <nav aria-label="Разделы" className={styles.nav}>
            {NAV_ITEMS.map((item, index) => (
              <NavLink key={item.to} to={item.to} end={item.to === '/'}
                className={({ isActive }) => cn(styles.navItem, isActive && styles.active)}
                onClick={() => setOpen(false)}>
                <span className={styles.index}>0{index + 1}</span><span>{item.label}</span>
                <span className={styles.navArrow} aria-hidden="true">↗</span>
              </NavLink>
            ))}
          </nav>
          {authed ? (
            <button type="button" className={styles.authAction} onClick={handleLogout} disabled={loggingOut}>
              <span>{loggingOut ? 'Выходим…' : 'Выйти'}</span>
              <span className={styles.authActionMark} aria-hidden="true">→</span>
            </button>
          ) : (
            <Link className={styles.authAction} to={`/login?next=${loginNext}`}>
              <span>Войти</span>
              <span className={styles.authActionMark} aria-hidden="true">→</span>
            </Link>
          )}
          <div className={styles.railFooter}><span className={styles.statusDot} /> АКУСТИЧЕСКОЕ ВОСПРИЯТИЕ<br />Компьютерный слух для беспилотных автомобилей</div>
        </div>
      </dialog>
    </>
  );
}
