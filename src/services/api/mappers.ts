import {formatClock, formatExpiryShort, formatSlaLabel} from '../../utils/dateUtils';
import type {
  AssignmentStep,
  CompletedOrder,
  ExpiredAssignment,
  HsdItemStatus,
  HsdOrder,
  HsdOrderStatus,
  Operator,
  OrderQueue,
  PickItem,
  PickerAvailability,
  ShiftSummary,
} from '../../types';

const ASSIGNMENT_STEPS: readonly AssignmentStep[] = [
  'assigned',
  'bag_scan',
  'product_scan',
  'photo',
  'rack_scan',
  'completed',
];

function mapAssignmentStep(raw: unknown): AssignmentStep | null {
  const s = String(raw ?? '');
  return (ASSIGNMENT_STEPS as readonly string[]).includes(s) ? (s as AssignmentStep) : null;
}

function isoOrNull(raw: unknown): string | null {
  if (raw == null || raw === '') {
    return null;
  }
  const d = new Date(raw as string);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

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
    currentStep: mapAssignmentStep(raw.currentStep),
    assignmentExpiresAt: isoOrNull(raw.assignmentExpiresAt),
    acceptedAt: isoOrNull(raw.acceptedAt),
  };
}

function mapShiftSummary(raw: unknown): ShiftSummary | null {
  const s = raw as Record<string, unknown> | null;
  if (!s?.shiftId) {
    return null;
  }
  return {
    shiftId: String(s.shiftId),
    name: String(s.name ?? 'Shift'),
    startAt: isoOrNull(s.startAt) ?? '',
    endAt: isoOrNull(s.endAt) ?? '',
  };
}

export function mapAvailability(raw: unknown): PickerAvailability | null {
  const a = raw as Record<string, unknown> | null;
  if (!a || typeof a !== 'object') {
    return null;
  }
  return {
    eligible: a.eligible === true,
    code: a.code ? String(a.code) : null,
    message: a.message ? String(a.message) : null,
    isOnline: a.isOnline === true,
    onBreak: a.onBreak === true,
    activeShift: mapShiftSummary(a.activeShift),
    startableShift: mapShiftSummary(a.startableShift),
  };
}

export function mapOrderQueue(raw: Record<string, unknown> | null | undefined): OrderQueue {
  const rows = Array.isArray(raw?.orders) ? (raw!.orders as Record<string, unknown>[]) : [];
  const expired = Array.isArray(raw?.recentlyExpired)
    ? (raw!.recentlyExpired as Record<string, unknown>[])
    : [];
  return {
    orders: rows.map(mapHsdOrder),
    inProgressOrderId: raw?.inProgressOrderId ? String(raw.inProgressOrderId) : null,
    activeCount: Number(raw?.activeCount ?? rows.length),
    maxActive: Number(raw?.maxActive ?? 0),
    assignmentTtlMinutes: Number(raw?.assignmentTtlMinutes ?? 0),
    recentlyExpired: expired
      .filter(e => e.orderId)
      .map(
        (e): ExpiredAssignment => ({
          orderId: String(e.orderId),
          expiredAt: isoOrNull(e.expiredAt) ?? '',
          step: e.step ? String(e.step) : null,
        }),
      ),
    availability: mapAvailability(raw?.availability),
  };
}

export function mapCompletedOrder(raw: Record<string, unknown>): CompletedOrder {
  const rack = (raw.rack as Record<string, unknown> | null) ?? null;
  // Backend `mapOrderView` exposes top-level `units` / `lines`. `scanSummary` is legacy/optional.
  const scan = (raw.scanSummary as Record<string, unknown> | null) ?? null;
  const units = Number(raw.units ?? scan?.units ?? raw.unitCount ?? 0);
  const lines = Number(raw.lines ?? scan?.lines ?? raw.lineCount ?? 0);
  return {
    id: String(raw.id ?? raw.orderId ?? ''),
    completedAt: isoOrNull(raw.completedAt),
    // Backend sends `assignedAt`; `acceptedAt` is not a contract field.
    acceptedAt: isoOrNull(raw.acceptedAt) ?? isoOrNull(raw.assignedAt),
    rackCode: String(rack?.code ?? ''),
    rider: String(rack?.rider ?? ''),
    units,
    lines,
    scannedUnits: scan?.scannedUnits != null ? Number(scan.scannedUnits) : null,
    notFoundLines: Number(scan?.notFoundLines ?? 0),
    substitutedLines: Number(scan?.substitutedLines ?? 0),
    pickTimeSeconds: raw.pickTimeSeconds != null ? Number(raw.pickTimeSeconds) : undefined,
  };
}

const HANDOVER_COPY: Record<string, string> = {
  ALREADY_HANDED_OVER: 'Order already handed over',
  WRONG_STATUS: 'Order is not ready for handover',
  WRONG_HUB: 'This order does not belong to this hub',
  ORDER_CANCELLED: 'This order was cancelled',
  ORDER_NOT_LIVE: 'This order was completed and is no longer on your live list.',
  ORDER_ALREADY_ASSIGNED: 'Another operator has already accepted this order',
  INVALID_BAG_QR: 'Invalid order/package',
  INVALID_RACK_QR: 'Invalid rack code',
  ORDER_NOT_FOUND: 'Invalid order/package',
  RACK_OCCUPIED: 'This rack is already assigned to another order',
  BAG_ALREADY_USED: 'This bag is already linked to another open order. Use a different bag.',
  INVALID_TRANSITION: 'This order has moved on. Go back to Home to reload it.',
  ORDER_NOT_PICKABLE: 'This order is no longer open for picking. Go back to Home to reload it.',
  PHOTO_NOT_VERIFIED: 'Bag photo must be verified before assigning a rack.',
  BAG_NOT_SCANNED: 'Scan the bag for this order first.',
  ITEMS_NOT_SCANNED: 'Some items in this order are not scanned yet. Finish the pick list first.',
  ACCESS_DENIED: 'This order is assigned to another operator.',
  ASSIGNMENT_EXPIRED:
    'This order expired after no activity and was reassigned. Pick your next order from Home.',
  ANOTHER_ORDER_IN_PROGRESS: 'Finish the order you already started before starting another.',
  ORDER_CAP_REACHED: 'You already have the maximum number of assigned orders.',
  ASSIGNMENT_BUSY: 'Orders are being updated. Try again in a moment.',
  SCAN_REQUIRED: 'Scan every item before confirming the pick.',
  NO_BOOKED_SHIFT: 'No booked shift is running right now. Book a shift slot to receive orders.',
  ACTIVE_ORDER_IN_PROGRESS: 'Finish your current order before ending your shift.',
  SHIFT_NOT_STARTED: 'Start your shift to receive orders.',
  OUTSIDE_SHIFT_WINDOW: 'Your shift is not running right now.',
  LOCATION_REQUIRED: 'Turn on location. A shift can only start at the store.',
  OUTSIDE_GEOFENCE: 'You are too far from the store to start this shift.',
  MOCK_LOCATION: 'Turn off mock location before starting your shift.',
};

export function mapHhdScanMessage(code?: string, fallback?: string): string {
  if (code && HANDOVER_COPY[code]) {
    return HANDOVER_COPY[code];
  }
  return fallback || 'Scan was rejected. Try again.';
}

export function mapPickItem(raw: Record<string, unknown>): PickItem {
  const sku = String(raw.sku ?? raw.itemCode ?? '');
  const barcode = String(raw.barcode ?? '').trim();
  const crate = String(raw.crate ?? '');
  const imageUrl = String(raw.imageUrl ?? raw.image ?? '').trim();
  return {
    id: String(raw.id ?? ''),
    name: String(raw.name ?? 'Item'),
    crate: crate || sku,
    sku: sku || crate,
    barcode: barcode || undefined,
    imageUrl: imageUrl || undefined,
    gram: String(raw.gram ?? raw.packSize ?? '—'),
    mrp: formatMrp(raw.mrp),
    expiry: formatExpiryShort((raw.expiry as string | null) ?? (raw.expiryDate as string | null)),
    bin: String(raw.bin ?? raw.location ?? ''),
    qty: Number(raw.qty ?? raw.quantity ?? 1) || 1,
    status: mapItemStatus(raw.status),
    scannedQty: Number(raw.scannedQty ?? raw.scannedQuantity ?? 0) || 0,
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

export interface BackendHsdProfile {
  id?: string | null;
  _id?: string | null;
  pickerId?: string | null;
  name?: string | null;
  mobile?: string | null;
  phone?: string | null;
  email?: string | null;
  role?: string | null;
  warehouse?: string | null;
  darkstore?: string | null;
  deviceId?: string | null;
  shift?: {startTime?: string; endTime?: string} | string | null;
}

export const HSD_PICKER_ROLE = 'picker';
export const HSD_ROLE_DENIED_MESSAGE = 'Access denied. HSD is available only for Picker users.';

/**
 * Backend is authoritative; this only refuses to build a session from a
 * response that is not a Picker account with an id.
 */
export function assertPickerProfile(profile: BackendHsdProfile | null | undefined): void {
  const role = String(profile?.role ?? '').trim().toLowerCase();
  if (role !== HSD_PICKER_ROLE) {
    throw {status: 403, code: 'HSD_ROLE_FORBIDDEN', message: HSD_ROLE_DENIED_MESSAGE};
  }
  if (!String(profile?.id ?? profile?._id ?? '').trim()) {
    throw {status: 0, code: 'invalid_profile', message: 'Could not load your profile. Please sign in again.'};
  }
}

/**
 * Identity fields (id / name / phone / email / role) always come from the
 * backend profile. `prev` only carries dashboard stats, and only when it is
 * the same account.
 */
export function mapOperatorFromProfile(
  profile: BackendHsdProfile,
  prev?: Operator | null,
): Operator {
  const id = String(profile.id ?? profile._id ?? '');
  const same = prev && prev.id === id ? prev : null;
  const name = profile.name?.trim() || '';
  const mobile = String(profile.mobile ?? profile.phone ?? '').trim();
  const shiftObj = profile.shift && typeof profile.shift === 'object' ? profile.shift : null;
  const shift =
    shiftObj && (shiftObj.startTime || shiftObj.endTime)
      ? `${shiftObj.startTime ?? ''} — ${shiftObj.endTime ?? ''}`.trim()
      : typeof profile.shift === 'string'
        ? profile.shift
        : 'N/A';
  const role = String(profile.role ?? '').trim();
  return {
    id,
    pickerId: profile.pickerId ?? undefined,
    name,
    initials: initials(name),
    phone: mobile ? formatMobile(mobile) : '',
    role: role ? role.charAt(0).toUpperCase() + role.slice(1) : '',
    zone: profile.warehouse || 'N/A',
    deviceId: profile.deviceId || 'N/A',
    darkstore: profile.darkstore || profile.warehouse || 'N/A',
    shift,
    todayComplete: same?.todayComplete ?? 0,
    accuracy: same?.accuracy ?? 'N/A',
    avgTime: same?.avgTime ?? 'N/A',
    email: profile.email ?? '',
    warehouse: profile.warehouse ?? '',
    mobile,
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
