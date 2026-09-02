import type {AppDispatch, RootState} from '../../store';
import {scannerActions} from '../../store/slices/scannerSlice';
import {pickActions} from '../../store/slices/pickSlice';
import {deviceActions} from '../../store/slices/deviceSlice';
import {timings} from '../../theme';
import {itemApi, bagApi, rackApi} from '../api';
import {SEED} from '../../constants/config';
import type {ScanKind} from '../../types';

export type ScanScreenKind = 'bag' | 'pick' | 'rack';

export const routeToScanKind = (route?: string): ScanScreenKind | null => {
  switch (route) {
    case 'BagScan':
      return 'bag';
    case 'ActivePick':
      return 'pick';
    case 'RackScan':
      return 'rack';
    default:
      return null;
  }
};

interface RunnerDeps {
  dispatch: AppDispatch;
  getState: () => RootState;
  navigate: (name: string) => void;
}

const FEEDBACK = {
  error: {
    title: 'Unreadable barcode',
    detail:
      'That code isn’t recognised. Check the label is clean and flat, then scan again.',
  },
  duplicate: {
    title: 'Already scanned',
    detail: 'This unit is already in the bag. Skip it and scan the next unit.',
  },
  reject: {
    title: 'Rejected by server',
    detail:
      'This item isn’t part of ORD-2048. Set it aside and continue with the pick list.',
  },
  scannerOffline: {
    title: 'Scanner offline',
    detail:
      'The scan engine is not responding. Reconnect it, then pull the trigger again.',
  },
} as const;

/**
 * Faithful port of the prototype's doScan/resolveScan/registerItemScan/showFeedback
 * chain. One module-level timer set — the device runs a single scan session.
 */
class ScanRunner {
  private deps: RunnerDeps | null = null;
  private resolveTimer: ReturnType<typeof setTimeout> | null = null;
  private navTimer: ReturnType<typeof setTimeout> | null = null;
  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  bind(deps: RunnerDeps) {
    this.deps = deps;
  }

  clearTimers() {
    [this.resolveTimer, this.navTimer, this.feedbackTimer].forEach(
      t => t && clearTimeout(t),
    );
    this.resolveTimer = this.navTimer = this.feedbackTimer = null;
  }

  private showFeedback(kind: ScanKind, title: string, detail: string) {
    if (!this.deps) {
      return;
    }
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
    }
    this.deps.dispatch(scannerActions.showFeedback({kind, title, detail}));
    if (kind === 'success' || kind === 'queued') {
      this.feedbackTimer = setTimeout(
        () => this.deps?.dispatch(scannerActions.dismissFeedback()),
        timings.autoFeedbackDismiss,
      );
    }
  }

  dismiss() {
    if (this.feedbackTimer) {
      clearTimeout(this.feedbackTimer);
    }
    this.deps?.dispatch(scannerActions.dismissFeedback());
  }

  /** mirrors go(): clear every timer + feedback, then navigate */
  private go(name: string) {
    this.clearTimers();
    this.deps?.dispatch(scannerActions.scanStop());
    this.deps?.dispatch(scannerActions.dismissFeedback());
    this.deps?.navigate(name);
  }

  /** entry point — mirrors doScan(kind) */
  run(kind: ScanKind, screen: ScanScreenKind | null) {
    const d = this.deps;
    if (!d || !screen) {
      return;
    }
    const state = d.getState();
    if (state.scanner.feedback) {
      return;
    }
    if (!state.device.scannerAvailable) {
      this.showFeedback('error', FEEDBACK.scannerOffline.title, FEEDBACK.scannerOffline.detail);
      return;
    }
    if (this.resolveTimer) {
      clearTimeout(this.resolveTimer);
    }
    d.dispatch(scannerActions.scanStart());
    this.resolveTimer = setTimeout(
      () => this.resolve(kind, screen),
      timings.scanResolve,
    );
  }

  private resolve(kind: ScanKind, screen: ScanScreenKind) {
    const d = this.deps;
    if (!d) {
      return;
    }
    d.dispatch(scannerActions.scanStop());

    if (kind === 'error') {
      this.showFeedback('error', FEEDBACK.error.title, FEEDBACK.error.detail);
      return;
    }
    if (kind === 'duplicate') {
      this.showFeedback('duplicate', FEEDBACK.duplicate.title, FEEDBACK.duplicate.detail);
      return;
    }
    if (kind === 'reject') {
      this.showFeedback('reject', FEEDBACK.reject.title, FEEDBACK.reject.detail);
      return;
    }
    // success
    if (screen === 'bag') {
      const order = d.getState().pick.order;
      bagApi.scan({qrCode: order.bag.code, orderId: order.id}).catch(() => {});
      this.showFeedback('success', 'Bag linked', `${order.bag.code} · ${order.bag.size}`);
      d.dispatch(pickActions.setOrderStatus('bag_scanned'));
      this.navTimer = setTimeout(() => this.go('OrderOverview'), timings.advanceScreen);
      return;
    }
    if (screen === 'rack') {
      const order = d.getState().pick.order;
      rackApi.scan({qrCode: `${order.rack.code} (${order.rack.rider})`, orderId: order.id}).catch(() => {});
      this.showFeedback('success', 'Rack assigned', `${order.rack.code} · ${order.rack.rider}`);
      d.dispatch(pickActions.setOrderStatus('completed'));
      this.navTimer = setTimeout(() => this.go('OrderComplete'), timings.advanceScreen);
      return;
    }
    this.registerItemScan();
  }

  /** mirrors registerItemScan() */
  private registerItemScan() {
    const d = this.deps;
    if (!d) {
      return;
    }
    const before = d.getState().pick;
    const item = before.items[before.itemIndex];
    if (!item) {
      return;
    }
    const offline = d.getState().device.network === 'offline';
    const nextCount = before.scannedCount + 1;

    itemApi
      .scan({barcodeData: item.crate, orderId: before.order.id, deviceId: SEED.deviceId})
      .catch(() => {});

    d.dispatch(pickActions.registerScan());
    if (offline) {
      d.dispatch(deviceActions.incrementPending());
    }

    const kind: ScanKind = offline ? 'queued' : 'success';
    const title = offline ? 'Queued offline' : 'Scan confirmed';
    this.showFeedback(kind, title, `${item.name} · ${nextCount} of ${item.qty}`);

    if (d.getState().pick.pickComplete) {
      this.navTimer = setTimeout(
        () => this.go('Completion'),
        timings.lastItemToCompletion,
      );
    }
  }

  /** mirrors notFound() */
  notFound() {
    const d = this.deps;
    if (!d) {
      return;
    }
    const before = d.getState().pick;
    const item = before.items[before.itemIndex];
    if (!item) {
      return;
    }
    itemApi.markNotFound(item.id).catch(() => {});
    d.dispatch(pickActions.markNotFound());
    this.showFeedback('duplicate', 'Marked not found', `${item.name} flagged for substitution.`);
    if (d.getState().pick.pickComplete) {
      this.navTimer = setTimeout(
        () => this.go('Completion'),
        timings.lastItemToCompletion,
      );
    }
  }

  /** mirrors submitManual() */
  submitManual(value: string, screen: ScanScreenKind | null) {
    const d = this.deps;
    const v = value.trim();
    if (!d || !v || !screen) {
      return;
    }
    d.dispatch(scannerActions.closeManual());
    if (screen === 'bag') {
      this.showFeedback('success', 'Bag linked', v);
      d.dispatch(pickActions.setOrderStatus('bag_scanned'));
      this.navTimer = setTimeout(() => this.go('OrderOverview'), timings.advanceScreen);
    } else if (screen === 'rack') {
      this.showFeedback('success', 'Rack assigned', v);
      d.dispatch(pickActions.setOrderStatus('completed'));
      this.navTimer = setTimeout(() => this.go('OrderComplete'), timings.advanceScreen);
    } else if (screen === 'pick') {
      this.registerItemScan();
    }
  }
}

export const scanRunner = new ScanRunner();
