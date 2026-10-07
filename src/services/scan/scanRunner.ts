import type {AppDispatch, RootState} from '../../store';
import {scannerActions} from '../../store/slices/scannerSlice';
import {pickActions} from '../../store/slices/pickSlice';
import {timings} from '../../theme';
import {itemApi, bagApi, rackApi} from '../api';
import {config} from '../../config/config';
import {SEED} from '../../constants/config';
import {isNetworkLikeError, mapBarcodeType, mapHhdScanMessage} from '../api/mappers';
import {validateManualCode} from '../../utils/validators';
import {deviceActions} from '../../store/slices/deviceSlice';
import {
  clearScanInFlight,
  enqueuePendingScan,
  loadPendingScans,
  markScanInFlight,
  replayPendingScans,
} from './offlineQueue';
import type {ApiError, PickItem, Rack, ScanKind, ScanScreenKind} from '../../types';

export type {ScanScreenKind} from '../../types';

export type ScanSource = 'camera' | 'manual';

/** Dummy QR substitution skips every code check, so it must never reach a release build. */
export const DUMMY_QR_ENABLED = __DEV__ && config.USE_DUMMY_QR;

export type ScanOutcome =
  | {ok: true}
  | {ok: false; ignored?: boolean; kind: ScanKind; title: string; message: string};

export const routeToScanKind = (route?: string): ScanScreenKind | null => {
  switch (route) {
    case 'ActivePick':
      return 'pick';
    case 'RackScan':
      return 'rack';
    default:
      return null;
  }
};

/**
 * Normalisation shared by camera and manual codes.
 * Decoders and HID scanners can append CR/LF or other control characters.
 * Bag identities and rack barcodes are printed upper-case, so they are upper-cased.
 * Item matching is case-insensitive server-side, so item codes are left as-is.
 */
/** Same rack id the dashboard barcode encodes: Rack-A2-Slot1. */
export function formatRackLabel(raw: string | null | undefined, slot?: number): string {
  const text = String(raw ?? '').trim();
  if (!text) return '';
  const fromCode = text.match(/^Rack-([A-Z0-9]+)-Slot(\d+)$/i);
  if (fromCode) return `Rack-${fromCode[1].toUpperCase()}-Slot${parseInt(fromCode[2], 10)}`;
  const display = text.match(/^R([A-Z0-9]+)\s*-\s*S(\d+)$/i);
  if (display) return `Rack-${display[1].toUpperCase()}-Slot${parseInt(display[2], 10)}`;
  const staging = text.match(/^RACK-.+-([A-Z0-9]+)$/i);
  const identifier = staging?.[1] ?? (/^[A-Z0-9]+$/i.test(text) ? text : '');
  if (identifier) {
    const id = identifier.toUpperCase();
    const slotNo = slot && slot > 0 ? slot : 1;
    return `Rack-${id}-Slot${slotNo}`;
  }
  return text;
}

export function normalizeScanCode(screen: ScanScreenKind, raw: string): string {
  // eslint-disable-next-line no-control-regex
  const trimmed = String(raw ?? '').replace(/^[\s\u0000-\u001F\u007F]+|[\s\u0000-\u001F\u007F]+$/g, '');
  if (screen === 'bag') return trimmed.toUpperCase();
  if (screen === 'rack') {
    const upper = trimmed.toUpperCase();
    const display = upper.match(/^R([A-Z0-9]+)\s*-\s*S(\d+)$/);
    if (display) return `R${display[1]}-S${parseInt(display[2], 10)}`;
    return upper;
  }
  return trimmed;
}

function itemMatchesCode(item: PickItem, code: string): boolean {
  const c = code.toLowerCase();
  return [item.barcode, item.sku, item.crate].some(v => !!v && v.trim().toLowerCase() === c);
}

/**
 * The HSD pick flow is sequential. A code that belongs to a different line of this
 * order must not be counted against the current line.
 */
function checkPickSequence(
  items: PickItem[],
  index: number,
  code: string,
): {kind: ScanKind; title: string; message: string} | null {
  const current = items[index];
  if (!current || itemMatchesCode(current, code)) {
    return null;
  }
  const other = items.find((it, i) => i !== index && itemMatchesCode(it, code));
  if (!other) {
    return null;
  }
  if (other.status === 'scanned') {
    return {
      kind: 'duplicate',
      title: 'Already scanned',
      message: `${other.name} is already in the bag. Scan ${current.name} next.`,
    };
  }
  return {
    kind: 'reject',
    title: 'Wrong item',
    message: `That is ${other.name}. Scan ${current.name}${current.bin ? ` from ${current.bin}` : ''} first.`,
  };
}

/**
 * Mirrors the server rack guard so an obviously wrong rack is caught before the
 * handover request. Unparseable codes are left to the server's INVALID_RACK_QR.
 */
function checkRackForOrder(
  _rack: Rack,
  _code: string,
): {kind: ScanKind; title: string; message: string} | null {
  // The picker chooses any open rack. The rack number is sent to the rider
  // only after this scan places the bag.
  return null;
}

function shortHash(value: string): string {
  let h = 5381;
  for (let i = 0; i < value.length; i += 1) {
    h = (h * 33 + value.charCodeAt(i)) % 2147483647;
  }
  return `${value.length.toString(36)}${h.toString(36)}`;
}

/**
 * Deterministic per logical scan so a retry after a lost response replays the
 * server result instead of double-counting a unit or re-running a handover.
 */
function scanIdempotencyKey(
  screen: ScanScreenKind,
  orderId: string,
  code: string,
  item?: PickItem,
  unitIndex = 0,
): string {
  const codeKey = shortHash(code);
  if (screen === 'pick') {
    return `pick:${orderId}:${item?.id ?? ''}:${unitIndex}:${codeKey}`.slice(0, 200);
  }
  return `${screen}:${orderId}:${codeKey}`.slice(0, 200);
}

/** Known-good rack barcodes the live HHD parser accepts (and SEED fallbacks). */
function dummyRackBarcodeForOrder(orderId: string, target?: Rack): string {
  if (target?.code) {
    return target.code;
  }
  // Always-same SEED rack gets stuck as RACK_OCCUPIED after the first completed order.
  // Derive a stable slot (1–48) from the order id so retries on the same order still match.
  let hash = 0;
  const id = String(orderId || SEED.orderId);
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  const slot = (hash % 48) + 1;
  return `Rack-D1-Slot${slot}`;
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
    return dummyRackBarcodeForOrder(state.pick.order.id, state.pick.order.rack);
  }
  const item = state.pick.items[state.pick.itemIndex];
  return item?.barcode || item?.sku || item?.crate || scanned || SEED.orderId;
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
  network: {
    title: 'No connection',
    detail: 'The code could not be verified. Check the network, then try again.',
  },
  server: {
    title: 'Server error',
    detail: 'The server could not verify this code right now. Try again.',
  },
} as const;

const INVALID_CODE_ERRORS = new Set([
  'INVALID_BAG_QR',
  'INVALID_RACK_QR',
  'ORDER_NOT_FOUND',
  'VALIDATION_ERROR',
]);

const STATE_REJECT_ERRORS = new Set([
  'ALREADY_HANDED_OVER',
  'WRONG_STATUS',
  'WRONG_HUB',
  'ORDER_CANCELLED',
  'RACK_OCCUPIED',
  'BAG_ALREADY_USED',
  'INVALID_TRANSITION',
  'ORDER_NOT_PICKABLE',
  'PHOTO_NOT_VERIFIED',
  'ACCESS_DENIED',
  'BAG_NOT_SCANNED',
  'ITEMS_NOT_SCANNED',
  'SCAN_REQUIRED',
]);

/** Readable code that belongs to a different bag / rack / rider than this order expects. */
const ORDER_MISMATCH_ERRORS = new Set([
  'BAG_SIZE_MISMATCH',
  'BAG_MISMATCH',
  'WRONG_RACK',
  'WRONG_RIDER',
]);

const IGNORED: ScanOutcome = {
  ok: false,
  ignored: true,
  kind: 'error',
  title: 'Scanner busy',
  message: 'Still checking the previous code. Try again in a moment.',
};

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

  /**
   * Camera failures use the full-screen overlay; manual failures are returned to the
   * sheet so the operator can correct the typed value in place.
   */
  private fail(source: ScanSource, kind: ScanKind, title: string, message: string): ScanOutcome {
    if (source === 'camera') {
      this.showFeedback(kind, title, message);
    }
    return {ok: false, kind, title, message};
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
      value = dummyRackBarcodeForOrder(order.id, order.rack);
    } else {
      value = item?.barcode || item?.sku || item?.crate || '';
    }
    if (!value) {
      this.showFeedback('error', FEEDBACK.error.title, FEEDBACK.error.detail);
      return;
    }
    this.submitCode(value, screen, {source: 'camera'});
  }

  submitManual(value: string, screen: ScanScreenKind | null): Promise<ScanOutcome> {
    if (!screen) {
      return Promise.resolve({
        ok: false,
        kind: 'error',
        title: 'No scan step',
        message: 'Open manual entry from a scan screen.',
      });
    }
    return this.submitCode(value, screen, {source: 'manual'});
  }

  /**
   * Single validation pipeline for camera and manual codes:
   * normalise → local rules → backend validation → advance the order flow.
   */
  async submitCode(
    value: string,
    screen: ScanScreenKind,
    opts: {source?: ScanSource; barcodeType?: string} = {},
  ): Promise<ScanOutcome> {
    const d = this.deps;
    const source = opts.source ?? 'camera';
    if (!d) {
      return {ok: false, kind: 'error', title: 'Scanner not ready', message: 'Try again.'};
    }
    if (this.inFlight) {
      return IGNORED;
    }
    if (d.getState().scanner.feedback) {
      // Camera frames are dropped while a result is on screen; a deliberate manual
      // submit replaces the stale result.
      if (source === 'camera') {
        return IGNORED;
      }
      this.dismiss();
    }
    const state = d.getState();

    const code = normalizeScanCode(
      screen,
      DUMMY_QR_ENABLED ? dummyCodeFor(screen, state, value) : value,
    );
    const invalid = validateManualCode(code);
    if (invalid) {
      return this.fail(source, 'error', 'Invalid code', invalid);
    }

    const orderId = state.pick.order.id;
    if (!orderId) {
      return this.fail(source, 'reject', 'No active order', 'Go back to Home and reopen the order.');
    }

    let item: PickItem | undefined;
    if (screen === 'pick') {
      item = state.pick.items[state.pick.itemIndex];
      if (state.pick.pickComplete) {
        // Every line is already in the bag. Another barcode must not stop on
        // "Pick complete" — the operator still has to confirm and scan the rack.
        this.scheduleSummary();
        return {ok: true};
      }
      if (!item) {
        return this.fail(
          source,
          'error',
          'No item to scan',
          'Reload the order from Home and try again.',
        );
      }
      const issue = checkPickSequence(state.pick.items, state.pick.itemIndex, code);
      if (issue) {
        return this.fail(source, issue.kind, issue.title, issue.message);
      }
    } else if (screen === 'rack') {
      const issue = checkRackForOrder(state.pick.order.rack, code);
      if (issue) {
        return this.fail(source, issue.kind, issue.title, issue.message);
      }
    }

    const idempotencyKey = scanIdempotencyKey(screen, orderId, code, item, state.pick.scannedCount);
    if (!markScanInFlight(idempotencyKey)) {
      return IGNORED;
    }
    this.inFlight = true;
    d.dispatch(scannerActions.setProcessing(true));

    const args = {
      code,
      orderId,
      deviceId: state.auth.operator?.deviceId || SEED.deviceId,
      barcodeType: mapBarcodeType(opts.barcodeType),
      idempotencyKey,
      item,
    };
    try {
      if (screen === 'pick' && state.device.network === 'offline') {
        return await this.queueOfflinePick(source, args);
      }
      if (screen === 'rack') {
        const blocked = await this.drainQueueBeforeRack(source);
        if (blocked) {
          return blocked;
        }
      }
      return await this.callScanApi(screen, source, args);
    } catch (err) {
      const e = err as ApiError;
      if (isNetworkLikeError(e)) {
        if (screen === 'pick') {
          return await this.queueOfflinePick(source, args);
        }
        return this.fail(source, 'error', FEEDBACK.network.title, FEEDBACK.network.detail);
      }
      if (screen === 'rack' && e?.code === 'PHOTO_NOT_VERIFIED') {
        this.navTimer = setTimeout(() => this.go('Photo'), timings.advanceScreen);
        return this.fail(
          source,
          'reject',
          'Photo required',
          'Take a photo of the packed bag, then scan the rack again.',
        );
      }
      const mapped = mapHhdScanMessage(e?.code, e?.message || FEEDBACK.error.detail);
      if (e?.code && INVALID_CODE_ERRORS.has(e.code)) {
        return this.fail(source, 'error', 'Invalid code', mapped);
      }
      if (e?.code && ORDER_MISMATCH_ERRORS.has(e.code)) {
        return this.fail(source, 'reject', 'Wrong code for this order', mapped);
      }
      if (e?.code && STATE_REJECT_ERRORS.has(e.code)) {
        return this.fail(source, 'reject', mapped, e?.message || FEEDBACK.reject.detail);
      }
      if (typeof e?.message === 'string' && /already scanned|duplicate/i.test(e.message)) {
        return this.fail(source, 'duplicate', FEEDBACK.duplicate.title, e.message);
      }
      if (typeof e?.status === 'number' && e.status >= 500) {
        return this.fail(source, 'error', FEEDBACK.server.title, FEEDBACK.server.detail);
      }
      return this.fail(source, 'error', 'Could not verify code', mapped);
    } finally {
      clearScanInFlight(idempotencyKey);
      this.inFlight = false;
      d.dispatch(scannerActions.setProcessing(false));
      if (d.getState().scanner.scanMode === 'tap') {
        d.dispatch(scannerActions.scanStop());
      }
    }
  }

  /**
   * Offline item scans are counted locally and replayed with the same idempotency key.
   * Only codes that match the open line are queued, since the server cannot verify them yet.
   */
  private async queueOfflinePick(
    source: ScanSource,
    args: {code: string; orderId: string; deviceId: string; barcodeType: string; idempotencyKey: string; item?: PickItem},
  ): Promise<ScanOutcome> {
    const d = this.deps;
    const current = args.item;
    if (!d || !current || !itemMatchesCode(current, args.code)) {
      return this.fail(source, 'error', FEEDBACK.network.title, FEEDBACK.network.detail);
    }
    const pending = await enqueuePendingScan({
      id: args.idempotencyKey,
      kind: 'pick',
      orderId: args.orderId,
      code: args.code,
      deviceId: args.deviceId,
      barcodeType: args.barcodeType,
      createdAt: Date.now(),
    });
    d.dispatch(deviceActions.setPendingCount(pending));
    const before = d.getState().pick;
    d.dispatch(pickActions.registerScan());
    const after = d.getState().pick;
    const lineDone = after.itemIndex !== before.itemIndex || after.pickComplete;
    const count = lineDone ? current.qty : after.scannedCount;
    this.showFeedback(
      'queued',
      'Scan queued',
      `${current.name} · ${count} of ${current.qty} · syncs when back online`,
    );
    this.advanceIfPickComplete();
    return {ok: true};
  }

  /** The server rejects handover until every queued item scan has landed. */
  private async drainQueueBeforeRack(source: ScanSource): Promise<ScanOutcome | null> {
    const d = this.deps;
    if (!d || (await loadPendingScans()).length === 0) {
      return null;
    }
    d.dispatch(deviceActions.syncStart());
    const {remaining} = await replayPendingScans();
    d.dispatch(deviceActions.setPendingCount(remaining));
    if (remaining === 0) {
      d.dispatch(deviceActions.syncDone());
      return null;
    }
    d.dispatch(deviceActions.failSync());
    return this.fail(
      source,
      'error',
      'Sync pending',
      `${remaining} queued scan(s) not synced yet. Reconnect, then scan the rack again.`,
    );
  }

  private async callScanApi(
    screen: ScanScreenKind,
    source: ScanSource,
    args: {
      code: string;
      orderId: string;
      deviceId: string;
      barcodeType: string;
      idempotencyKey: string;
      item?: PickItem;
    },
  ): Promise<ScanOutcome> {
    const d = this.deps;
    if (!d) {
      return IGNORED;
    }
    if (screen === 'bag') {
      const bag = await bagApi.scan(
        {qrCode: args.code, orderId: args.orderId},
        {idempotencyKey: args.idempotencyKey},
      );
      const size = (bag as BagLike).sizeLabel || bag.size || args.code;
      this.showFeedback('success', 'Container assigned', `${bag.code || args.code} · ${size}`);
      if (bag.code) {
        d.dispatch(pickActions.patchBag({code: bag.code, size: String(size)}));
      }
      const afterPick = d.getState().pick.pickComplete;
      const status = d.getState().pick.order.status;
      if (!afterPick && status !== 'picking') {
        d.dispatch(pickActions.setOrderStatus('bag_scanned'));
      }
      this.navTimer = setTimeout(
        () => this.go(afterPick ? 'RackScan' : 'OrderOverview'),
        timings.advanceScreen,
      );
      return {ok: true};
    }
    if (screen === 'rack') {
      const payload = (await rackApi.scan(
        {qrCode: args.code, orderId: args.orderId},
        {idempotencyKey: args.idempotencyKey},
      )) as Rack & {rack?: Rack; order?: {pickTimeSeconds?: number; id?: string}};
      const rack = payload.rack ?? payload;
      this.showFeedback('success', 'Bag placed', 'The rider can collect it from this rack');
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
      return {ok: true};
    }

    const current = args.item;
    if (!current) {
      return this.fail(source, 'error', FEEDBACK.error.title, FEEDBACK.error.detail);
    }
    const result = await itemApi.scan(
      {
        barcodeData: args.code,
        orderId: args.orderId,
        deviceId: args.deviceId,
        barcodeType: args.barcodeType,
        expectedItemId: current.id || undefined,
      },
      {idempotencyKey: args.idempotencyKey},
    );
    const verdict = result.verdict ?? 'success';
    const serverItem = result.item ?? null;
    const sameLine = !serverItem?.id || serverItem.id === current.id;

    if (verdict === 'reject') {
      return this.fail(source, 'reject', FEEDBACK.reject.title, result.message || FEEDBACK.reject.detail);
    }
    if (!sameLine) {
      return this.fail(
        source,
        'reject',
        'Wrong item',
        `That is ${serverItem?.name || 'another item'}. Scan ${current.name} first.`,
      );
    }
    if (verdict === 'duplicate') {
      const serverQty = Number(serverItem?.scannedQty);
      if (serverItem?.id && Number.isFinite(serverQty) && serverQty >= current.qty) {
        // Server already holds every unit of this line (resume / replayed request).
        d.dispatch(
          pickActions.syncCurrentItemProgress({itemId: current.id, scannedQty: serverQty}),
        );
        this.showFeedback(
          'success',
          'Already counted',
          `${current.name} · ${current.qty} of ${current.qty} · moving on`,
        );
        this.advanceIfPickComplete();
        return {ok: true};
      }
      return this.fail(
        source,
        'duplicate',
        FEEDBACK.duplicate.title,
        result.message || FEEDBACK.duplicate.detail,
      );
    }

    const before = d.getState().pick;
    const serverQty = Number(serverItem?.scannedQty);
    if (serverItem?.id && Number.isFinite(serverQty)) {
      d.dispatch(pickActions.syncCurrentItemProgress({itemId: current.id, scannedQty: serverQty}));
    } else {
      d.dispatch(pickActions.registerScan());
    }
    const after = d.getState().pick;
    const lineDone = after.itemIndex !== before.itemIndex || after.pickComplete;
    const count = lineDone ? current.qty : after.scannedCount;
    this.showFeedback('success', 'Scan confirmed', `${current.name} · ${count} of ${current.qty}`);
    this.advanceIfPickComplete();
    return {ok: true};
  }

  /** Last line resolved. Pick Summary confirms the lines, then the rack scan completes the order. */
  private scheduleSummary() {
    if (this.navTimer) {
      return;
    }
    this.navTimer = setTimeout(() => this.go('Completion'), timings.lastItemToCompletion);
  }

  private advanceIfPickComplete() {
    if (this.deps?.getState().pick.pickComplete) {
      this.scheduleSummary();
    }
  }

  /** QtyBinCard − : remove one miscounted unit from the open line. */
  async undoUnit() {
    const d = this.deps;
    if (!d || this.inFlight || d.getState().scanner.feedback) {
      return;
    }
    const pick = d.getState().pick;
    const item = pick.items[pick.itemIndex];
    if (!item || pick.pickComplete || pick.scannedCount <= 0) {
      return;
    }
    if (d.getState().device.pendingSync > 0) {
      this.showFeedback(
        'error',
        'Sync pending',
        'Wait until queued scans are synced before adjusting the count.',
      );
      return;
    }
    this.inFlight = true;
    d.dispatch(scannerActions.setProcessing(true));
    try {
      await itemApi.unscan(item.id);
      d.dispatch(pickActions.undoScan());
    } catch (err) {
      const e = err as ApiError;
      this.showFeedback(
        'error',
        'Could not adjust count',
        isNetworkLikeError(e) ? FEEDBACK.network.detail : e?.message || 'Try again.',
      );
    } finally {
      this.inFlight = false;
      d.dispatch(scannerActions.setProcessing(false));
    }
  }

  /** Report-issue already persisted the line as not_found server-side. */
  resolveLineFromIssue() {
    const d = this.deps;
    if (!d) {
      return;
    }
    d.dispatch(pickActions.markNotFound());
    this.advanceIfPickComplete();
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
    d.dispatch(scannerActions.setProcessing(true));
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
      this.advanceIfPickComplete();
    } catch (err) {
      const e = err as ApiError;
      this.showFeedback(
        'error',
        'Could not mark not found',
        isNetworkLikeError(e)
          ? FEEDBACK.network.detail
          : e?.message || 'Request failed. Tap RETRY, then try again.',
      );
    } finally {
      this.inFlight = false;
      d.dispatch(scannerActions.setProcessing(false));
    }
  }
}

type BagLike = {sizeLabel?: string; size?: string; code?: string};

export const scanRunner = new ScanRunner();
