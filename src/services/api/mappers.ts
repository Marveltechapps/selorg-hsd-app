import {formatClock, formatExpiryShort, formatSlaLabel} from '../../utils/dateUtils';
import type {HsdItemStatus, HsdOrder, HsdOrderStatus, Operator, PickItem} from '../../types';

function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .map(w => w[0].toUpperCase())
    .join('')
    .slice(0, 2);
}

function formatMobile(mobile: string): string {
  const digits = mobile.replace(/\D/g, '').slice(-10);
  if (digits.length === 10) {
    return `+91 ${digits.slice(0, 5)} ${digits.slice(5)}`;
  }
  return mobile;
}

function formatMrp(raw: unknown): string {
  if (raw == null || raw === '') {
    return '—';
  }
  const n = Number(raw);
  if (Number.isFinite(n)) {
    return `₹${n}`;
  }
  const s = String(raw);
  return s.startsWith('₹') ? s : s;
}

function mapOrderStatus(raw: unknown): HsdOrderStatus {
  const s = String(raw || '');
  if (
    s === 'pending' ||
    s === 'received' ||
    s === 'bag_scanned' ||
    s === 'picking' ||
    s === 'completed'
  ) {
    return s;
  }
  if (s === 'photo_verified' || s === 'rack_assigned' || s === 'handed_off') {
    return 'completed';
  }
  return 'pending';
}

function mapItemStatus(raw: unknown): HsdItemStatus {
  const s = String(raw || 'pending');
  if (
    s === 'pending' ||
    s === 'scanned' ||
    s === 'not_found' ||
    s === 'substituted' ||
    s === 'completed'
  ) {
    return s;
  }
  return 'pending';
}

export interface BackendCurrentOrder {
  order: Record<string, unknown> | null;
  items?: Record<string, unknown>[];
}

export function mapHsdOrder(raw: Record<string, unknown>): HsdOrder {
  const bag = (raw.bag as Record<string, unknown> | null) ?? null;
  const rack = (raw.rack as Record<string, unknown> | null) ?? null;
  const bagSize = String(bag?.sizeLabel ?? bag?.size ?? raw.recommendedBagSize ?? '');
  return {
    id: String(raw.id ?? ''),
    assignedAt: formatClock((raw.assignedAt as string | null) ?? null),
    priority: String(raw.priority ?? 'normal'),
    units: Number(raw.units ?? 0),
    lines: Number(raw.lines ?? 0),
    zone: String(raw.zoneLabel ?? raw.zone ?? '—'),
    slaLabel: formatSlaLabel(
      (raw.slaDueAt as string | null) ?? null,
      raw.targetTimeSeconds as number | null,
    ),
    recommendedBag: bagSize || '—',
    status: mapOrderStatus(raw.status),
    bag: {
      code: String(bag?.code ?? raw.bagId ?? ''),
      size: bagSize,
    },
    rack: {
      code: String(rack?.code ?? ''),
      slot: String(rack?.slot ?? ''),
      rider: String(rack?.rider ?? ''),
    },
    pickTimeSeconds:
      raw.pickTimeSeconds != null ? Number(raw.pickTimeSeconds) : undefined,
  };
}

const HANDOVER_COPY: Record<string, string> = {
  ALREADY_HANDED_OVER: 'Order already handed over',
  WRONG_STATUS: 'Order is not ready for handover',
  WRONG_HUB: 'This order does not belong to this hub',
  ORDER_CANCELLED: 'This order was cancelled',
  ORDER_ALREADY_ASSIGNED: 'Another operator has already accepted this order',
  INVALID_BAG_QR: 'Invalid order/package',
  INVALID_RACK_QR: 'Invalid rack code',
  ORDER_NOT_FOUND: 'Invalid order/package',
  RACK_OCCUPIED: 'This rack is already assigned to another order',
};

export function mapHhdScanMessage(code?: string, fallback?: string): string {
  if (code && HANDOVER_COPY[code]) {
    return HANDOVER_COPY[code];
  }
  return fallback || 'Scan was rejected. Try again.';
}

export function mapPickItem(raw: Record<string, unknown>): PickItem {
  const sku = String(raw.itemCode ?? raw.sku ?? '');
  const crate = String(raw.crate ?? sku);
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? 'Item'),
    crate,
    sku: sku || crate,
    gram: String(raw.gram ?? raw.packSize ?? '—'),
    mrp: formatMrp(raw.mrp),
    expiry: formatExpiryShort((raw.expiry as string | null) ?? (raw.expiryDate as string | null)),
    bin: String(raw.bin ?? raw.location ?? ''),
    qty: Number(raw.qty ?? raw.quantity ?? 1) || 1,
    status: mapItemStatus(raw.status),
  };
}

export function mapCurrentOrderPayload(payload: BackendCurrentOrder | null | undefined): {
  order: HsdOrder | null;
  items: PickItem[];
} {
  if (!payload?.order) {
    return {order: null, items: []};
  }
  return {
    order: mapHsdOrder(payload.order),
    items: (payload.items ?? []).map(mapPickItem),
  };
}

export function mapOperatorFromProfile(
  profile: {
    name?: string | null;
    mobile?: string | null;
    email?: string | null;
    role?: string;
    warehouse?: string | null;
    darkstore?: string | null;
    deviceId?: string | null;
    shift?: {startTime?: string; endTime?: string} | string | null;
  },
  prev?: Operator | null,
): Operator {
  const name = profile.name?.trim() || prev?.name || 'Operator';
  const shiftObj = profile.shift && typeof profile.shift === 'object' ? profile.shift : null;
  const shift =
    shiftObj && (shiftObj.startTime || shiftObj.endTime)
      ? `${shiftObj.startTime ?? ''} — ${shiftObj.endTime ?? ''}`.trim()
      : typeof profile.shift === 'string'
        ? profile.shift
        : prev?.shift ?? 'N/A';
  return {
    name,
    initials: initials(name),
    phone: profile.mobile ? formatMobile(profile.mobile) : prev?.phone ?? '',
    role: profile.role ? profile.role.charAt(0).toUpperCase() + profile.role.slice(1) : prev?.role ?? '',
    zone: profile.warehouse ?? prev?.zone ?? 'N/A',
    deviceId: profile.deviceId ?? prev?.deviceId ?? 'N/A',
    darkstore: profile.darkstore ?? profile.warehouse ?? prev?.darkstore ?? 'N/A',
    shift,
    todayComplete: prev?.todayComplete ?? 0,
    accuracy: prev?.accuracy ?? 'N/A',
    avgTime: prev?.avgTime ?? 'N/A',
    email: profile.email ?? prev?.email ?? '',
    warehouse: profile.warehouse ?? prev?.warehouse ?? '',
    mobile: profile.mobile ?? prev?.mobile ?? '',
  };
}

export function createIdempotencyKey(prefix: string): string {
  const rand = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}-${rand}`.slice(0, 200);
}

export function mapBarcodeType(raw?: string): 'qr' | 'ean13' | 'ean8' | 'code128' | 'code39' | 'upc' | 'other' {
  const t = String(raw || '').toLowerCase();
  if (t === 'qr') {
    return 'qr';
  }
  if (t === 'ean-13' || t === 'ean13') {
    return 'ean13';
  }
  if (t === 'ean-8' || t === 'ean8') {
    return 'ean8';
  }
  if (t === 'code-128' || t === 'code128') {
    return 'code128';
  }
  if (t === 'code-39' || t === 'code39') {
    return 'code39';
  }
  if (t === 'upc-a' || t === 'upc-e' || t === 'upc') {
    return 'upc';
  }
  return 'other';
}

export function isNetworkLikeError(err: {status?: number; code?: string} | null | undefined): boolean {
  if (!err) {
    return false;
  }
  return err.status === 0 || err.code === 'network' || err.code === 'timeout';
}
