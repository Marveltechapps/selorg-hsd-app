import type {AppDispatch, RootState} from '../../store';
import {scannerActions} from '../../store/slices/scannerSlice';
import {pickActions} from '../../store/slices/pickSlice';
import {deviceActions} from '../../store/slices/deviceSlice';
import {timings} from '../../theme';
import {itemApi, bagApi, rackApi} from '../api';
import {config} from '../../config/config';
import {SEED} from '../../constants/config';
import {createIdempotencyKey, isNetworkLikeError, mapBarcodeType, mapHhdScanMessage} from '../api/mappers';
import {
  clearScanInFlight,
  enqueuePendingScan,
  markScanInFlight,
  type PendingScanKind,
} from './offlineQueue';
import type {ApiError, Rack, ScanKind} from '../../types';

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

/** Known-good codes the live HHD parsers accept (and SEED fallbacks). */
function dummyRackQrForOrder(orderId: string): string {
  // Always-same SEED rack gets stuck as RACK_OCCUPIED after the first completed order.
  // Derive a stable slot (1–48) from the order id so retries on the same order still match.
  let hash = 0;
  const id = String(orderId || SEED.orderId);
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  const slot = (hash % 48) + 1;
  return `Rack-D1-Slot${slot} (${SEED.rider})`;
}

function dummyCodeFor(
  screen: ScanScreenKind,
  state: RootState,
  scanned?: string,
): string {
  if (screen === 'bag') {
    return SEED.bagCode;
  }
  if (screen === 'rack') {
    return dummyRackQrForOrder(state.pick.order.id);
  }
  const item = state.pick.items[state.pick.itemIndex];
  return item?.sku || item?.crate || scanned || SEED.orderId;
}

function resolveSubmitCode(
  screen: ScanScreenKind,
  scanned: string,
  state: RootState,
): string {
  if (config.USE_DUMMY_QR) {
    return dummyCodeFor(screen, state, scanned);
  }
  return scanned.trim();
}

interface RunnerDeps {
  dispatch: AppDispatch;
  getState: () => RootState;
  navigate: (name: string, params?: object) => void;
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
      'This item isn’t part of this order. Set it aside and continue with the pick list.',
  },
  scannerOffline: {
    title: 'Scanner offline',
    detail:
      'The scan engine is not responding. Reconnect it, then pull the trigger again.',
  },
  cameraUnavailable: {
    title: 'Camera unavailable',
    detail: 'Live scanning needs a native rebuild with camera enabled. Use manual entry for now.',
  },
} as const;

class ScanRunner {
  private deps: RunnerDeps | null = null;
  private resolveTimer: ReturnType<typeof setTimeout> | null = null;
  private navTimer: ReturnType<typeof setTimeout> | null = null;
  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;
  private inFlight = false;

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

  private go(name: string) {
    this.clearTimers();
    this.deps?.dispatch(scannerActions.scanStop());
    this.deps?.dispatch(scannerActions.dismissFeedback());
    const orderId = this.deps?.getState().pick.order.id;
    this.deps?.navigate(name, orderId ? {orderId} : undefined);
  }

  cameraUnavailable() {
    this.showFeedback(
      'error',
      FEEDBACK.cameraUnavailable.title,
      FEEDBACK.cameraUnavailable.detail,
    );
  }

  /**
   * Simulator / injected outcomes. Success goes through the real scan APIs
   * using the current order's known code. Other kinds only show feedback.
   */
  run(kind: ScanKind, screen: ScanScreenKind | null) {
    const d = this.deps;
    if (!d || !screen) {
      return;
    }
    const state = d.getState();
    if (state.scanner.feedback || this.inFlight) {
      return;
    }
    if (!state.device.scannerAvailable) {
      this.showFeedback('error', FEEDBACK.scannerOffline.title, FEEDBACK.scannerOffline.detail);
      return;
    }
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
    const order = state.pick.order;
    const item = state.pick.items[state.pick.itemIndex];
    let value = '';
    if (screen === 'bag') {
      value = order.bag.code || SEED.bagCode;
    } else if (screen === 'rack') {
      value = dummyRackQrForOrder(order.id);
    } else {
      value = item?.sku || item?.crate || '';
    }
    if (config.USE_DUMMY_QR) {
      value = dummyCodeFor(screen, state, value);
    }
    if (!value) {
      this.showFeedback('error', FEEDBACK.error.title, FEEDBACK.error.detail);
      return;
    }
    this.submitCode(value, screen);
  }

  async submitManual(
    value: string,
    screen: ScanScreenKind | null,
  ): Promise<{ok: true} | {ok: false; message: string}> {
    const d = this.deps;
    if (!d || !screen || this.inFlight) {
      return {ok: false, message: 'Scanner is busy. Try again.'};
    }
    const v = value.trim();
    if ((!v && !config.USE_DUMMY_QR) || v.length > 128) {
      return {ok: false, message: 'Enter a valid code.'};
    }
    const ok = await this.submitCode(v || dummyCodeFor(screen, d.getState()), screen);
    if (ok) {
      return {ok: true};
    }
    const fb = d.getState().scanner.feedback;
    return {
      ok: false,
      message: fb?.detail || fb?.title || 'Code rejected. Try again.',
    };
  }

  async submitCode(
    value: string,
    screen: ScanScreenKind,
    barcodeType?: string,
  ): Promise<boolean> {
    const d = this.deps;
    if (!d || !value.trim() || this.inFlight) {
      return false;
    }
    const state = d.getState();
    if (state.scanner.feedback) {
      return false;
    }
    const code = resolveSubmitCode(screen, value, state);
    if (!code) {
      return false;
    }
    this.inFlight = true;
    d.dispatch(scannerActions.scanStart());
    const orderId = state.pick.order.id;
    const kind: PendingScanKind = screen === 'bag' ? 'bag' : screen === 'rack' ? 'rack' : 'pick';
    const idempotencyKey = createIdempotencyKey(`${kind}:${orderId}:${code}`);
    if (!markScanInFlight(idempotencyKey)) {
      this.inFlight = false;
      d.dispatch(scannerActions.scanStop());
      return false;
    }

    const mappedType = mapBarcodeType(barcodeType);
    const deviceId = state.auth.operator?.deviceId || SEED.deviceId;
    const offline = state.device.network === 'offline';

    try {
      if (offline) {
        await this.queueAndContinue(kind, {
          id: idempotencyKey,
          kind,
          orderId,
          code,
          deviceId,
          barcodeType: mappedType,
          createdAt: Date.now(),
        }, screen, code);
        return true;
      }
      await this.callScanApi(kind, {
        code,
        orderId,
        deviceId,
        barcodeType: mappedType,
        idempotencyKey,
      });
      return true;
    } catch (err) {
      const e = err as ApiError;
      if (isNetworkLikeError(e)) {
        await this.queueAndContinue(kind, {
          id: idempotencyKey,
          kind,
          orderId,
          code,
          deviceId,
          barcodeType: mappedType,
          createdAt: Date.now(),
        }, screen, code);
        return true;
      }
      const detail = mapHhdScanMessage(e?.code, e?.message || FEEDBACK.error.detail);
      if (
        e?.code === 'INVALID_BAG_QR' ||
        e?.code === 'INVALID_RACK_QR' ||
        e?.code === 'ORDER_NOT_FOUND'
      ) {
        this.showFeedback('error', 'Invalid code', detail);
      } else if (
        e?.code === 'ALREADY_HANDED_OVER' ||
        e?.code === 'WRONG_STATUS' ||
        e?.code === 'WRONG_HUB' ||
        e?.code === 'ORDER_CANCELLED' ||
        e?.code === 'RACK_OCCUPIED'
      ) {
        this.showFeedback('reject', detail, e?.message || FEEDBACK.reject.detail);
      } else if (typeof e?.message === 'string' && /already scanned|duplicate/i.test(e.message)) {
        this.showFeedback('duplicate', FEEDBACK.duplicate.title, e.message);
      } else {
        this.showFeedback('error', FEEDBACK.error.title, detail);
      }
      return false;
    } finally {
      clearScanInFlight(idempotencyKey);
      this.inFlight = false;
      d.dispatch(scannerActions.scanStop());
    }
  }

  private async callScanApi(
    kind: PendingScanKind,
    args: {
      code: string;
      orderId: string;
      deviceId: string;
      barcodeType: string;
      idempotencyKey: string;
    },
  ) {
    const d = this.deps;
    if (!d) {
      return;
    }
    if (kind === 'bag') {
      const bag = await bagApi.scan(
        {qrCode: args.code, orderId: args.orderId},
        {idempotencyKey: args.idempotencyKey},
      );
      const size = (bag as BagLike).sizeLabel || bag.size || args.code;
      this.showFeedback('success', 'Bag linked', `${bag.code || args.code} · ${size}`);
      d.dispatch(pickActions.setOrderStatus('bag_scanned'));
      if (bag.code) {
        d.dispatch(pickActions.patchBag({code: bag.code, size: String(size)}));
      }
      this.navTimer = setTimeout(() => this.go('OrderOverview'), timings.advanceScreen);
      return;
    }
    if (kind === 'rack') {
      const payload = (await rackApi.scan(
        {qrCode: args.code, orderId: args.orderId},
        {idempotencyKey: args.idempotencyKey},
      )) as Rack & {rack?: Rack; order?: {pickTimeSeconds?: number; id?: string}};
      const rack = payload.rack ?? payload;
      this.showFeedback('success', 'Rack assigned', `${rack.code || args.code}`);
      d.dispatch(pickActions.setOrderStatus('completed'));
      if (rack.code) {
        d.dispatch(
          pickActions.patchRack({
            code: String(rack.code),
            slot: String(rack.slot || ''),
            rider: String(rack.rider || ''),
          }),
        );
      }
      const pickTimeSeconds = payload.order?.pickTimeSeconds;
      if (typeof pickTimeSeconds === 'number') {
        d.dispatch(pickActions.setPickTimeSeconds(pickTimeSeconds));
      }
      this.navTimer = setTimeout(() => this.go('OrderComplete'), timings.advanceScreen);
      return;
    }

    const result = await itemApi.scan(
      {
        barcodeData: args.code,
        orderId: args.orderId,
        deviceId: args.deviceId,
        barcodeType: args.barcodeType,
      },
      {idempotencyKey: args.idempotencyKey},
    );
    const verdict = result.verdict ?? 'success';
    if (verdict === 'reject') {
      this.showFeedback('reject', FEEDBACK.reject.title, result.message || FEEDBACK.reject.detail);
      return;
    }
    if (verdict === 'duplicate') {
      this.showFeedback(
        'duplicate',
        FEEDBACK.duplicate.title,
        result.message || FEEDBACK.duplicate.detail,
      );
      return;
    }
    this.registerItemScanLocal(args.code, false);
  }

  private async queueAndContinue(
    kind: PendingScanKind,
    op: Parameters<typeof enqueuePendingScan>[0],
    screen: ScanScreenKind,
    code: string,
  ) {
    const d = this.deps;
    if (!d) {
      return;
    }
    const remaining = await enqueuePendingScan(op);
    d.dispatch(deviceActions.setPendingCount(remaining));
    d.dispatch(deviceActions.setNetwork('offline'));
    if (kind === 'bag') {
      this.showFeedback('queued', 'Queued offline', code);
      d.dispatch(pickActions.setOrderStatus('bag_scanned'));
      this.navTimer = setTimeout(() => this.go('OrderOverview'), timings.advanceScreen);
      return;
    }
    if (kind === 'rack') {
      this.showFeedback('queued', 'Queued offline', code);
      d.dispatch(pickActions.setOrderStatus('completed'));
      this.navTimer = setTimeout(() => this.go('OrderComplete'), timings.advanceScreen);
      return;
    }
    this.registerItemScanLocal(code, true);
  }

  private registerItemScanLocal(_code: string, queued: boolean) {
    const d = this.deps;
    if (!d) {
      return;
    }
    const before = d.getState().pick;
    const item = before.items[before.itemIndex];
    if (!item) {
      return;
    }
    const nextCount = before.scannedCount + 1;
    d.dispatch(pickActions.registerScan());
    this.showFeedback(
      queued ? 'queued' : 'success',
      queued ? 'Queued offline' : 'Scan confirmed',
      `${item.name} · ${nextCount} of ${item.qty}`,
    );
    if (d.getState().pick.pickComplete) {
      this.navTimer = setTimeout(
        () => this.go('Completion'),
        timings.lastItemToCompletion,
      );
    }
  }

  async notFound() {
    const d = this.deps;
    if (!d || this.inFlight) {
      return;
    }
    if (d.getState().scanner.feedback) {
      return;
    }
    const before = d.getState().pick;
    const item = before.items[before.itemIndex];
    if (!item) {
      return;
    }

    this.inFlight = true;
    d.dispatch(scannerActions.scanStart());
    try {
      const result = await itemApi.markNotFound(item.id);
      // Advance local pick only after backend confirms.
      d.dispatch(pickActions.markNotFound());
      const status = result?.status ?? 'not_found';
      this.showFeedback(
        'success',
        'Marked not found',
        `${item.name} · ${status.replace(/_/g, ' ')}`,
      );
      if (d.getState().pick.pickComplete) {
        this.navTimer = setTimeout(
          () => this.go('Completion'),
          timings.lastItemToCompletion,
        );
      }
    } catch (err) {
      const e = err as ApiError;
      this.showFeedback(
        'error',
        'Could not mark not found',
        e?.message || 'Request failed. Tap RETRY, then try again.',
      );
    } finally {
      this.inFlight = false;
      d.dispatch(scannerActions.scanStop());
    }
  }
}

type BagLike = {sizeLabel?: string; size?: string; code?: string};

export const scanRunner = new ScanRunner();
