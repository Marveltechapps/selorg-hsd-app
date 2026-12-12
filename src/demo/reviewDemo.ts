/**
 * App Store / Play Store review account.
 *
 * One fixed mobile number and OTP open a session served entirely from this file.
 * The session token is a local marker, not a credential: it is never sent to the
 * backend, and no real order, rack, or picker is reachable from it. Every other
 * number uses the live OTP flow unchanged.
 *
 * The number and OTP match `app-review.identity.ts` in selorg-service.
 */
import type {PaginationMeta} from '../services/api/client';
import type {HsdNotification} from '../services/api/notificationApi';
import type {ApiError, ScanScreenKind, Task} from '../types';

export const REVIEW_DEMO_PHONE = '8667769670';
export const REVIEW_DEMO_OTP = '8667';
const REVIEW_DEMO_TOKEN = 'review-demo-local-session';
const DEMO_RACK_CODE = 'Rack-A1-Slot1';

const HUB = 'DS-Adyar-01';
const DEVICE_ID = 'HSD-DEMO';
const SHIFT = {startTime: '00:00', endTime: '23:59'};

type LineStatus = 'pending' | 'scanned' | 'not_found';
type OrderStatus = 'pending' | 'received' | 'picking' | 'completed';

interface DemoLine {
  id: string;
  name: string;
  sku: string;
  packSize: string;
  mrp: number;
  bin: string;
  qty: number;
  scannedQty: number;
  status: LineStatus;
}

interface DemoOrder {
  id: string;
  priority: string;
  zone: string;
  lines: DemoLine[];
  status: OrderStatus;
  photoDone: boolean;
  rackCode: string | null;
  acceptedAt: string | null;
  completedAt: string | null;
}

function line(
  id: string,
  name: string,
  sku: string,
  packSize: string,
  mrp: number,
  bin: string,
  qty: number,
): DemoLine {
  return {id, name, sku, packSize, mrp, bin, qty, scannedQty: 0, status: 'pending'};
}

function order(id: string, priority: string, zone: string, lines: DemoLine[]): DemoOrder {
  return {
    id,
    priority,
    zone,
    lines,
    status: 'pending',
    photoDone: false,
    rackCode: null,
    acceptedAt: null,
    completedAt: null,
  };
}

function freshState() {
  return {
    onShift: true,
    deviceId: DEVICE_ID,
    warehouse: HUB,
    darkstore: HUB,
    orders: [
      order('DEMO-1001', 'high', 'Zone A', [
        line('demo-line-1', 'Organic Spinach', 'DEMO-SPINACH', '200 g', 35, 'A1-01', 1),
        line('demo-line-2', 'Farm Fresh Eggs', 'DEMO-EGGS', '6 pcs', 60, 'A1-04', 2),
      ]),
      order('DEMO-1002', 'medium', 'Zone A', [
        line('demo-line-3', 'Cold Pressed Coconut Oil', 'DEMO-OIL', '500 ml', 240, 'A2-02', 1),
        line('demo-line-4', 'Bananas', 'DEMO-BANANA', '1 kg', 55, 'A2-05', 1),
      ]),
      order('DEMO-1003', 'medium', 'Zone B', [
        line('demo-line-5', 'Tomatoes', 'DEMO-TOMATO', '500 g', 28, 'B1-01', 2),
        line('demo-line-6', 'Curd', 'DEMO-CURD', '400 g', 45, 'B1-03', 1),
        line('demo-line-7', 'Basmati Rice', 'DEMO-RICE', '1 kg', 130, 'B2-02', 1),
      ]),
    ],
    tasks: [
      {id: 'demo-task-1', title: 'Check handheld battery', sub: 'Start of shift', done: false},
      {id: 'demo-task-2', title: 'Restock packing bags', sub: 'Zone A', done: false},
    ] as Task[],
    notifications: [
      {
        id: 'demo-notification-1',
        type: 'order_assigned',
        title: 'Welcome to HSD Scanner',
        body: 'This is a demo account with sample orders.',
        orderId: 'DEMO-1001',
        taskId: null,
        read: false,
        at: new Date().toISOString(),
      },
    ] as HsdNotification[],
  };
}

let demo = freshState();

function fail(status: number, code: string, message: string): never {
  throw {status, code, message} as ApiError;
}

const NOT_IN_DEMO = 'This is not available in the demo account.';

const isOpen = (o: DemoOrder) => o.status === 'received' || o.status === 'picking';
const isPicked = (o: DemoOrder) => o.lines.every(l => l.status !== 'pending');
const unitsOf = (o: DemoOrder) => o.lines.reduce((sum, l) => sum + l.qty, 0);

function currentStep(o: DemoOrder): string {
  if (o.status === 'completed') {
    return 'completed';
  }
  if (o.status === 'pending') {
    return 'assigned';
  }
  if (o.status === 'received') {
    return 'bag_scan';
  }
  if (!isPicked(o)) {
    return 'product_scan';
  }
  return o.photoDone ? 'rack_scan' : 'photo';
}

function pickSeconds(o: DemoOrder): number | undefined {
  if (!o.acceptedAt || !o.completedAt) {
    return undefined;
  }
  return Math.max(1, Math.round((Date.parse(o.completedAt) - Date.parse(o.acceptedAt)) / 1000));
}

function rackView(o: DemoOrder) {
  if (!o.rackCode) {
    return null;
  }
  return {code: o.rackCode, slot: o.rackCode.replace(/^Rack-/, ''), rider: 'Demo Rider'};
}

function orderView(o: DemoOrder) {
  return {
    id: o.id,
    priority: o.priority,
    units: unitsOf(o),
    lines: o.lines.length,
    zone: o.zone,
    status: o.status,
    currentStep: currentStep(o),
    recommendedBagSize: 'M',
    bag: null,
    rack: rackView(o),
    // Relative to now so a waiting order never looks overdue during a long review.
    assignedAt: new Date(Date.now() - 2 * 60_000).toISOString(),
    slaDueAt: new Date(Date.now() + 15 * 60_000).toISOString(),
    assignmentExpiresAt: null,
    acceptedAt: o.acceptedAt,
    completedAt: o.completedAt,
    pickTimeSeconds: pickSeconds(o),
  };
}

function lineView(l: DemoLine) {
  return {...l, barcode: l.sku};
}

function withLines(o: DemoOrder) {
  return {order: orderView(o), items: o.lines.map(lineView)};
}

function availability() {
  const now = new Date();
  const shift = {
    shiftId: 'demo-shift',
    name: 'Demo Shift',
    startAt: new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString(),
    endAt: new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59).toISOString(),
  };
  return {
    eligible: demo.onShift,
    code: demo.onShift ? null : 'SHIFT_NOT_STARTED',
    message: demo.onShift ? null : 'Start your shift to receive orders.',
    isOnline: demo.onShift,
    onBreak: false,
    activeShift: demo.onShift ? shift : null,
    startableShift: demo.onShift ? null : shift,
  };
}

function profile() {
  return {
    id: 'review-demo-picker',
    pickerId: 'DEMO-PICKER',
    name: 'App Review Picker',
    mobile: REVIEW_DEMO_PHONE,
    phone: REVIEW_DEMO_PHONE,
    email: null,
    role: 'picker',
    warehouse: demo.warehouse,
    darkstore: demo.darkstore,
    deviceId: demo.deviceId,
    isActive: true,
    shift: SHIFT,
  };
}

function findOrder(id: unknown): DemoOrder {
  return (
    demo.orders.find(o => o.id === id) ?? fail(404, 'ORDER_NOT_FOUND', 'Order not found.')
  );
}

function findLine(id: string): DemoLine {
  const found = demo.orders.flatMap(o => o.lines).find(l => l.id === id);
  return found ?? fail(404, 'ITEM_NOT_FOUND', 'Item not found.');
}

function waitingOrders(): DemoOrder[] {
  return demo.orders.filter(o => isOpen(o) || (demo.onShift && o.status === 'pending'));
}

function scanItem(body: Record<string, unknown>) {
  const target = findOrder(body.orderId);
  const code = String(body.barcodeData ?? '').trim().toLowerCase();
  const item = target.lines.find(l => l.sku.toLowerCase() === code);
  if (!item) {
    return {verdict: 'reject', message: 'This item is not part of this order.', item: null};
  }
  const duplicate = item.status !== 'pending';
  if (!duplicate) {
    item.scannedQty += 1;
    if (item.scannedQty >= item.qty) {
      item.status = 'scanned';
    }
  }
  return {
    verdict: duplicate ? 'duplicate' : 'success',
    item: {id: item.id, name: item.name, qty: item.qty, scannedQty: item.scannedQty},
  };
}

function scanRack(body: Record<string, unknown>) {
  const target = findOrder(body.orderId);
  const match = String(body.qrCode ?? '').match(/^R(?:ACK-)?([A-Z0-9]+)-S(?:LOT)?(\d+)$/i);
  if (!match) {
    fail(400, 'INVALID_RACK_QR', 'Invalid rack code');
  }
  if (target.status !== 'picking') {
    fail(409, 'INVALID_TRANSITION', 'This order is not ready for a rack.');
  }
  if (!isPicked(target)) {
    fail(409, 'ITEMS_NOT_SCANNED', 'Some items are not scanned yet.');
  }
  if (!target.photoDone) {
    fail(409, 'PHOTO_NOT_VERIFIED', 'Bag photo must be verified before assigning a rack.');
  }
  target.rackCode = `Rack-${match[1].toUpperCase()}-Slot${Number(match[2])}`;
  target.status = 'completed';
  target.completedAt = new Date().toISOString();
  return {rack: rackView(target), order: orderView(target)};
}

function acceptOrder(target: DemoOrder) {
  if (target.status === 'completed') {
    fail(409, 'ORDER_NOT_PICKABLE', 'This order is no longer open for picking.');
  }
  if (demo.orders.some(o => o !== target && isOpen(o))) {
    fail(409, 'ANOTHER_ORDER_IN_PROGRESS', 'Finish the order you already started first.');
  }
  if (target.status === 'pending') {
    target.status = 'received';
    target.acceptedAt = new Date().toISOString();
  }
  return {accepted: true, ...withLines(target)};
}

function completedRows() {
  return demo.orders
    .filter(o => o.status === 'completed')
    .sort((a, b) => String(b.completedAt).localeCompare(String(a.completedAt)))
    .map(o => ({
      ...orderView(o),
      scanSummary: {
        scannedUnits: o.lines.reduce((sum, l) => sum + l.scannedQty, 0),
        notFoundLines: o.lines.filter(l => l.status === 'not_found').length,
        substitutedLines: 0,
      },
    }));
}

function dashboard() {
  const done = demo.orders.filter(o => o.status === 'completed');
  const seconds = done.reduce((sum, o) => sum + (pickSeconds(o) ?? 0), 0);
  return {
    user: {name: profile().name, deviceId: demo.deviceId, role: 'picker'},
    goals: {dailyTarget: 3, shiftTarget: 3, type: 'orders'},
    statistics: {
      todayCompleted: done.length,
      accuracyPercent: 100,
      averagePickTimeSeconds: done.length ? Math.round(seconds / done.length) : 0,
      slaCompliance: 100,
    },
    status: {
      current: 'waiting',
      assignmentMode: 'auto',
      connectionStatus: 'online',
      nextOrderETA: null,
      queuePosition: null,
    },
    shift: {...SHIFT, hoursWorked: 0, remainingTime: 0, breakScheduled: ''},
    notifications: [],
  };
}

/** Paths that carry an id. Returns undefined when nothing matches. */
function handleById(method: string, route: string, body: Record<string, unknown>): unknown {
  const [, resource, id, action = ''] = route.split('/').map(decodeURIComponent);

  if (resource === 'orders' && id?.startsWith('DEMO-')) {
    const target = findOrder(id);
    switch (`${method} ${action}`) {
      case 'GET ':
        return withLines(target);
      case 'PUT accept':
        return acceptOrder(target);
      case 'PUT status':
        if (body.status !== 'picking' || !isOpen(target)) {
          fail(409, 'INVALID_TRANSITION', 'This order has moved on.');
        }
        target.status = 'picking';
        return {status: target.status};
    }
  }
  if (method === 'GET' && resource === 'items' && id === 'order') {
    return findOrder(action).lines.map(lineView);
  }
  if (method === 'PUT' && resource === 'items' && action === 'not-found') {
    findLine(id).status = 'not_found';
    return {status: 'not_found'};
  }
  if (method === 'PUT' && resource === 'items' && action === 'unscan') {
    const item = findLine(id);
    item.scannedQty = Math.max(0, item.scannedQty - 1);
    item.status = 'pending';
    return {id, scannedQty: item.scannedQty};
  }
  if (method === 'PUT' && resource === 'tasks') {
    demo.tasks = demo.tasks.map(t => (t.id === id ? {...t, done: body.done === true} : t));
    return {ok: true};
  }
  if (method === 'PUT' && resource === 'notifications' && (id === 'read-all' || action === 'read')) {
    demo.notifications = demo.notifications.map(n =>
      id === 'read-all' || n.id === id ? {...n, read: true} : n,
    );
    return {ok: true};
  }
  if (method === 'PUT' && resource === 'photos' && action === 'verify') {
    return {verified: true};
  }
  return undefined;
}

function handleSession(method: string, path: string, body: Record<string, unknown>): unknown {
  const route = path.split('?')[0];

  switch (`${method} ${route}`) {
    case 'GET /auth/me':
    case 'GET /users/profile':
      return profile();
    case 'PUT /users/profile':
      demo.warehouse = String(body.warehouse ?? demo.warehouse);
      demo.darkstore = String(body.darkstore ?? demo.darkstore);
      demo.deviceId = String(body.deviceId ?? demo.deviceId);
      return profile();
    case 'GET /users/employment':
    case 'GET /users/contract':
      return {};
    case 'GET /users/linked-picker-profile':
      return {linked: false, picker: null};
    case 'POST /users/heartbeat':
      return {ok: true};
    case 'GET /devices/current':
      return {deviceId: demo.deviceId, darkstore: demo.darkstore, shift: '00:00 — 23:59'};
    case 'GET /dashboard':
      return dashboard();

    case 'GET /availability':
      return availability();
    case 'POST /availability/shift/start':
      // A reviewer is nowhere near the store: the position is dropped, not checked.
      demo.onShift = true;
      return availability();
    case 'POST /availability/shift/end':
      if (demo.orders.some(isOpen)) {
        fail(409, 'ACTIVE_ORDER_IN_PROGRESS', 'Finish your current order first.');
      }
      demo.onShift = false;
      return availability();

    case 'GET /orders/queue': {
      const orders = waitingOrders();
      return {
        orders: orders.map(orderView),
        inProgressOrderId: orders.find(isOpen)?.id ?? null,
        activeCount: orders.length,
        maxActive: demo.orders.length,
        assignmentTtlMinutes: 0,
        recentlyExpired: [],
        availability: availability(),
      };
    }
    case 'GET /orders/current': {
      const current = demo.orders.find(isOpen);
      return current ? withLines(current) : {order: null, items: []};
    }
    case 'GET /orders/available':
      return {orders: waitingOrders().map(orderView)};
    case 'GET /orders/completed':
      return completedRows();

    case 'POST /scanned-items':
      return scanItem(body);
    case 'POST /racks/scan':
      return scanRack(body);
    case 'POST /photos': {
      // The picture is never stored or sent. Multipart bodies carry no readable order id.
      const target = body.orderId ? findOrder(body.orderId) : demo.orders.find(isOpen);
      if (!target) {
        return fail(404, 'ORDER_NOT_FOUND', 'Order not found.');
      }
      target.photoDone = true;
      return {id: `demo-photo-${target.id}`, verified: true};
    }
    case 'POST /pick/report-issue': {
      const item = findOrder(body.orderId).lines.find(l => l.sku === body.sku);
      if (!item) {
        return fail(404, 'ITEM_NOT_FOUND', 'Item not found.');
      }
      item.status = 'not_found';
      return {pickIssueId: `demo-issue-${item.id}`, nextAction: 'SKIP_ITEM'};
    }

    case 'GET /tasks':
      return demo.tasks;
    case 'GET /notifications':
      return {
        items: demo.notifications,
        unreadCount: demo.notifications.filter(n => !n.read).length,
        hasNextPage: false,
      };
  }

  // Never fall through to the network with a demo session.
  return handleById(method, route, body) ?? fail(501, 'DEMO_UNAVAILABLE', NOT_IN_DEMO);
}

export function isReviewDemoToken(token?: string | null): boolean {
  return token === REVIEW_DEMO_TOKEN;
}

/** The code a reviewer can type, since they have no printed labels to scan. */
export function reviewDemoCode(
  token: string | null | undefined,
  screen: ScanScreenKind | null,
  itemSku?: string,
): string | null {
  if (!isReviewDemoToken(token)) {
    return null;
  }
  return screen === 'rack' ? DEMO_RACK_CODE : screen === 'pick' ? itemSku ?? null : null;
}

/**
 * Answer for the review account, or null when the call belongs to the backend.
 * Throws an ApiError for a refused call, as the API client does.
 */
export function reviewDemoResponse(
  method: string,
  path: string,
  rawBody: unknown,
  token: string | null,
): {payload: unknown; pagination: PaginationMeta | null} | null {
  const isForm = typeof FormData !== 'undefined' && rawBody instanceof FormData;
  const body = (isForm ? {} : rawBody ?? {}) as Record<string, unknown>;
  const answer = (payload: unknown) => ({payload, pagination: null});

  if (['/auth/send-otp', '/auth/resend-otp', '/auth/verify-otp'].includes(path)) {
    if (body.phone !== REVIEW_DEMO_PHONE) {
      return null;
    }
    if (path !== '/auth/verify-otp') {
      return answer({sent: true});
    }
    if (body.otp !== REVIEW_DEMO_OTP) {
      fail(400, 'INCORRECT_OTP', 'Incorrect code. Please try again.');
    }
    demo = freshState();
    return answer({token: REVIEW_DEMO_TOKEN, user: profile()});
  }
  if (!isReviewDemoToken(token)) {
    return null;
  }
  if (path === '/auth/logout') {
    demo = freshState();
    return answer({loggedOut: true});
  }
  return answer(handleSession(method, path, body));
}
