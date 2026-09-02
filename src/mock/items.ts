import type {PickItem} from '../types';

/** Exact pick list from the prototype (this.items). */
export const mockItems: PickItem[] = [
  {id: 'itm-1', name: 'Amul Gold Milk', crate: 'CR-1183', gram: '500 ml', mrp: '₹34', expiry: '12 Sep', bin: 'A3-04', qty: 2, status: 'pending'},
  {id: 'itm-2', name: 'Tata Salt', crate: 'CR-1207', gram: '1 kg', mrp: '₹28', expiry: '—', bin: 'B1-11', qty: 1, status: 'pending'},
  {id: 'itm-3', name: 'Aashirvaad Atta', crate: 'CR-0994', gram: '5 kg', mrp: '₹255', expiry: '02 Nov', bin: 'C2-07', qty: 1, status: 'pending'},
  {id: 'itm-4', name: 'Fortune Oil', crate: 'CR-1450', gram: '1 L', mrp: '₹145', expiry: '18 Dec', bin: 'C4-02', qty: 1, status: 'pending'},
  {id: 'itm-5', name: 'Nescafe Classic', crate: 'CR-1622', gram: '50 g', mrp: '₹170', expiry: '30 Jun', bin: 'D2-09', qty: 1, status: 'pending'},
];

export const mockTotalUnits = mockItems.reduce((a, b) => a + b.qty, 0); // 6
