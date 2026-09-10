export type HsdOrderStatus =
  | 'pending'
  | 'received'
  | 'bag_scanned'
  | 'picking'
  | 'completed';

export type HsdItemStatus = 'pending' | 'scanned' | 'not_found' | 'substituted' | 'completed';

export interface PickItem {
  id: string;
  name: string;
  crate: string;
  sku?: string;
  gram: string;
  mrp: string;
  expiry: string;
  bin: string;
  qty: number;
  status: HsdItemStatus;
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
