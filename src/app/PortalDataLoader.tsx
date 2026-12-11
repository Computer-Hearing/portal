import { useEffect } from 'react';
import { loadRemotePortalData } from '@/data/portalRemote';

/** Запускает фоновую загрузку удалённого portal.json при старте приложения. */
export function PortalDataLoader() {
  useEffect(() => {
    void loadRemotePortalData();
  }, []);

  return null;
}
