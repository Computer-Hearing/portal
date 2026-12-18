import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { AdminIcon } from '@/ui/icons';
import { Button, cn, Spinner } from '@/ui/ui';
import {
  ADMIN_API_BASE_URL,
  ADMIN_TABS,
  loadAdminModule,
  type AdminId,
  type AdminModule,
  type AdminTab,
} from './adminModules';
import styles from './tools.module.css';

type LoadStatus = 'loading' | 'ready' | 'error';

function AdminTabContent({ tab }: { tab: AdminTab }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let cancelled = false;
    let mounted: AdminModule | null = null;
    setStatus('loading');
    host.replaceChildren();

    loadAdminModule(tab.id)
      .then((module) => {
        if (cancelled) return;
        try {
          module.mount(host, { apiBaseUrl: ADMIN_API_BASE_URL });
          mounted = module;
          setStatus('ready');
        } catch (error) {
          try {
            module.unmount();
          } catch {
            // исходная ошибка монтирования важнее
          }
          throw error;
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        console.error(`Failed to load ${tab.id} admin module`, error);
        setStatus('error');
      });

    return () => {
      cancelled = true;
      if (mounted) {
        try {
          mounted.unmount();
        } catch (error) {
          console.error(`Failed to unmount ${tab.id} admin module`, error);
        }
        mounted = null;
      }
    };
  }, [tab.id, attempt]);

  const retry = () => {
    setStatus('loading');
    setAttempt((value) => value + 1);
  };

  return (
    <div className={styles.adminContent}>
      {status === 'loading' ? (
        <div className={styles.adminStatus} role="status">
          <Spinner />
          <span>Загружаем админку «{tab.label}»…</span>
        </div>
      ) : null}
      {status === 'error' ? (
        <div className={styles.adminStatus} role="alert">
          <p>Не удалось загрузить админку. Проверьте, что модуль доступен:</p>
          <code>{tab.url}</code>
          <Button onClick={retry}>Повторить</Button>
        </div>
      ) : null}
      <div ref={hostRef} className={styles.adminHost} />
    </div>
  );
}

/**
 * Один блок для внешних админок auth-proxy. Внутри — вкладки как в браузере:
 * первая посещённая вкладка монтирует свой бандл, остальные остаются
 * смонтированными и просто скрываются, чтобы не терять состояние.
 */
export function AdminBlock() {
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState<AdminId>(() => ADMIN_TABS[0].id);
  const [visited, setVisited] = useState<AdminId[]>([]);

  const activateTab = (id: AdminId) => {
    setActiveId(id);
    setVisited((current) => (current.includes(id) ? current : [...current, id]));
  };

  const toggle = () => {
    if (open) {
      setOpen(false);
      setVisited([]);
      return;
    }
    setOpen(true);
    setVisited([activeId]);
  };

  const onTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % ADMIN_TABS.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + ADMIN_TABS.length) % ADMIN_TABS.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = ADMIN_TABS.length - 1;

    if (nextIndex === null) return;
    event.preventDefault();

    const nextTab = ADMIN_TABS[nextIndex];
    activateTab(nextTab.id);
    document.getElementById(`admin-tab-${nextTab.id}`)?.focus();
  };

  return (
    <section className={styles.adminBlock} aria-labelledby="admin-block-title">
      <div className={styles.adminHeader}>
        <span className={styles.icon}>
          <AdminIcon />
        </span>
        <div className={styles.adminHeading}>
          <h2 id="admin-block-title" className={styles.title}>
            Администрирование
          </h2>
          <p className={styles.description}>
            Пользователи и аудит, прокси-маршруты. Доступ к разделам определяется правами вашей роли.
          </p>
        </div>
        <Button
          variant={open ? 'default' : 'accent'}
          onClick={toggle}
          aria-expanded={open}
          aria-controls="admin-workspace"
        >
          {open ? 'Свернуть' : 'Открыть'}
        </Button>
      </div>

      <div id="admin-workspace" className={styles.adminWorkspace} hidden={!open}>
        {open ? (
          <>
            <div className={styles.adminTabs} role="tablist" aria-label="Админки">
              {ADMIN_TABS.map((tab, index) => {
                const selected = tab.id === activeId;
                return (
                  <button
                    key={tab.id}
                    id={`admin-tab-${tab.id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`admin-panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    className={cn(styles.adminTab, selected && styles.adminTabActive)}
                    onClick={() => activateTab(tab.id)}
                    onKeyDown={(event) => onTabKeyDown(event, index)}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
            {ADMIN_TABS.map((tab) => {
              const selected = tab.id === activeId;
              return (
                <div
                  key={tab.id}
                  id={`admin-panel-${tab.id}`}
                  role="tabpanel"
                  aria-labelledby={`admin-tab-${tab.id}`}
                  hidden={!selected}
                  className={styles.adminPanel}
                >
                  {visited.includes(tab.id) ? <AdminTabContent tab={tab} /> : null}
                </div>
              );
            })}
          </>
        ) : null}
      </div>
    </section>
  );
}
