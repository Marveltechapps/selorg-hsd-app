import {storageService} from '../storage/storageService';
import {bagApi} from '../api/bagApi';
import {itemApi} from '../api/itemApi';
import {rackApi} from '../api/rackApi';
import {isNetworkLikeError} from '../api/mappers';
import type {ApiError} from '../../types';

export type PendingScanKind = 'bag' | 'rack' | 'pick';

export interface PendingScanOp {
  id: string;
  kind: PendingScanKind;
  orderId: string;
  code: string;
  deviceId?: string;
  barcodeType?: string;
  createdAt: number;
}

const KEY = storageService.KEYS.pendingScans;
const inFlight = new Set<string>();
let drainLock = false;

export async function loadPendingScans(): Promise<PendingScanOp[]> {
  const rows = await storageService.getItem<PendingScanOp[]>(KEY);
  return Array.isArray(rows) ? rows : [];
}

export async function savePendingScans(rows: PendingScanOp[]): Promise<void> {
  await storageService.setItem(KEY, rows);
}

export async function enqueuePendingScan(op: PendingScanOp): Promise<number> {
  const rows = await loadPendingScans();
  if (rows.some(r => r.id === op.id)) {
    return rows.length;
  }
  const next = [...rows, op];
  await savePendingScans(next);
  return next.length;
}

export async function removePendingScan(id: string): Promise<number> {
  const rows = await loadPendingScans();
  const next = rows.filter(r => r.id !== id);
  await savePendingScans(next);
  return next.length;
}

async function execute(op: PendingScanOp): Promise<void> {
  if (op.kind === 'bag') {
    await bagApi.scan({qrCode: op.code, orderId: op.orderId}, {idempotencyKey: op.id});
    return;
  }
  if (op.kind === 'rack') {
    await rackApi.scan({qrCode: op.code, orderId: op.orderId}, {idempotencyKey: op.id});
    return;
  }
  await itemApi.scan(
    {barcodeData: op.code, orderId: op.orderId, deviceId: op.deviceId, barcodeType: op.barcodeType},
    {idempotencyKey: op.id},
  );
}

function shouldKeep(err: unknown): boolean {
  const e = err as ApiError;
  if (isNetworkLikeError(e) || e?.status >= 500) {
    return true;
  }
  return false;
}

export async function replayPendingScans(): Promise<{remaining: number; replayed: number}> {
  if (drainLock) {
    const rows = await loadPendingScans();
    return {remaining: rows.length, replayed: 0};
  }
  drainLock = true;
  let replayed = 0;
  try {
    const rows = await loadPendingScans();
    const kept: PendingScanOp[] = [];
    for (const op of rows) {
      if (inFlight.has(op.id)) {
        kept.push(op);
        continue;
      }
      inFlight.add(op.id);
      try {
        await execute(op);
        replayed += 1;
      } catch (err) {
        if (shouldKeep(err)) {
          kept.push(op);
        }
      } finally {
        inFlight.delete(op.id);
      }
    }
    await savePendingScans(kept);
    return {remaining: kept.length, replayed};
  } finally {
    drainLock = false;
  }
}

export function markScanInFlight(id: string): boolean {
  if (inFlight.has(id)) {
    return false;
  }
  inFlight.add(id);
  return true;
}

export function clearScanInFlight(id: string): void {
  inFlight.delete(id);
}
