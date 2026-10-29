export type HsdOrderStatus =
  | 'pending'
  | 'received'
  | 'bag_scanned'
  | 'picking'
  | 'completed';

export type HsdItemStatus = 'pending' | 'scanned' | 'not_found' | 'substituted' | 'completed';

/** Backend-persisted workflow step the owner resumes at. */
export type AssignmentStep =
  | 'assigned'
  | 'bag_scan'
  | 'product_scan'
  | 'photo'
  | 'rack_scan'
  | 'completed';

export interface PickItem {
  id: string;
  name: string;
  crate: string;
  sku?: string;
  /** Printed barcode the scanner must match for this line. */
  barcode?: string;
  imageUrl?: string;
  gram: string;
  mrp: string;
  expiry: string;
  bin: string;
  qty: number;
  status: HsdItemStatus;
  /** Units the backend has already counted for this line. */
  scannedQty?: number;
}

export interface Bag {
  code: string;
  size: string;
}

export interface Rack {
  code: string;
  slot: string;
  rider: string;
}

export interface HsdOrder {
  id: string;
  assignedAt: string;
  priority: string;
  units: number;
  lines: number;
  zone: string;
  slaLabel: string;
  recommendedBag: string;
  status: HsdOrderStatus;
  bag: Bag;
  rack: Rack;
  pickTimeSeconds?: number;
  currentStep?: AssignmentStep | null;
  /** ISO time the assignment lapses without activity (server-enforced). */
  assignmentExpiresAt?: string | null;
  acceptedAt?: string | null;
}

export interface ShiftSummary {
  shiftId: string;
  name: string;
  startAt: string;
  endAt: string;
}

export interface PickerAvailability {
  eligible: boolean;
  code: string | null;
  message: string | null;
  isOnline: boolean;
  onBreak: boolean;
  activeShift: ShiftSummary | null;
  startableShift: ShiftSummary | null;
}

export interface ExpiredAssignment {
  orderId: string;
  expiredAt: string;
  step: string | null;
}

export interface OrderQueue {
  orders: HsdOrder[];
  inProgressOrderId: string | null;
  activeCount: number;
  maxActive: number;
  assignmentTtlMinutes: number;
  recentlyExpired: ExpiredAssignment[];
  availability: PickerAvailability | null;
}

export interface CompletedOrder {
  id: string;
  completedAt: string | null;
  acceptedAt: string | null;
  rackCode: string;
  rider: string;
  units: number;
  lines: number;
  scannedUnits: number | null;
  notFoundLines: number;
  substitutedLines: number;
  pickTimeSeconds?: number;
}

export interface CompletionItem {
  name: string;
  status: string;
  icon: string;
  tag: string;
}

export interface Task {
  id: string;
  title: string;
  sub: string;
  done: boolean;
}
