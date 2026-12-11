import { useSyncExternalStore } from 'react';
import { getPortalData, subscribePortalData, type PortalData } from './portal';

/**
 * Подписка на актуальные данные портала. Нужна страницам, которые читают
 * getProjects/getModels: при загрузке удалённого portal.json они
 * перерисовываются, не дожидаясь перезагрузки.
 */
export function usePortalData(): PortalData {
  return useSyncExternalStore(subscribePortalData, getPortalData, getPortalData);
}
