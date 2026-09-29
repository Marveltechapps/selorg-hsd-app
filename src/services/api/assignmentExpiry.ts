import {store} from '../../store';
import {pickActions} from '../../store/slices/pickSlice';
import {resetToMainTabs} from '../../navigation/navigationRef';
import {mapHhdScanMessage} from './mappers';

export const ASSIGNMENT_EXPIRED_CODE = 'ASSIGNMENT_EXPIRED';

/**
 * The server expired this Picker's assignment (no activity within the lease)
 * and handed the order to someone else. Drop the local pick so no screen keeps
 * working on it, and land on Home, which reloads the queue from the backend.
 */
export function notifyAssignmentExpired(message?: string): void {
  const {auth, pick} = store.getState();
  if (auth.status !== 'authenticated' || !pick.order.id) {
    return;
  }
  store.dispatch(pickActions.resetPick());
  store.dispatch(pickActions.setError(mapHhdScanMessage(ASSIGNMENT_EXPIRED_CODE, message)));
  resetToMainTabs();
}
