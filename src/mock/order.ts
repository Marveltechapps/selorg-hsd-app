import type {HsdOrder} from '../types';

export const mockOrder: HsdOrder = {
  id: 'ORD-2048',
  assignedAt: '12:41 PM',
  priority: 'normal',
  units: 6,
  lines: 5,
  zone: 'Zone A · Fresh',
  slaLabel: '8 min left',
  recommendedBag: '25L Medium 🟢',
  status: 'received',
  bag: {code: 'BAG-25-M-4471', size: '25L Medium'},
  rack: {code: 'Rack-D1-Slot3', slot: 'D1·S3', rider: 'Ravi Kumar'},
};

/** order-complete stats card */
export const mockCompleteStats = {
  pickTime: '2m 18s',
  rack: 'D1·S3',
  vsTarget: '−22s',
};
