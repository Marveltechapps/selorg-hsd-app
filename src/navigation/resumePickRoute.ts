import type {HsdOrder, MainStackParamList} from '../types';

export type ResumePickRoute = Exclude<
  keyof MainStackParamList,
  'MainTabs' | 'ProfileEdit' | 'Notifications' | 'Settings'
>;

interface ResumePickInput {
  order: HsdOrder;
  /** Local Redux: all lines finished. */
  pickComplete: boolean;
  /** Local Redux: bag photo already captured this session. */
  photoTaken: boolean;
}

/**
 * Map backend order status + in-session pick progress to the screen
 * where the operator should resume.
 * Happy path: accept → route → pick → container → handover.
 */
export function resolveResumePickRoute(input: ResumePickInput): ResumePickRoute {
  const {order, pickComplete, photoTaken} = input;
  const status = order.status;

  switch (order.currentStep) {
    case 'assigned':
      return 'OrderReceived';
    case 'bag_scan':
      return 'BagScan';
    case 'product_scan':
      if (status === 'bag_scanned') {
        return 'OrderOverview';
      }
      return pickComplete ? 'Completion' : 'ActivePick';
    case 'photo':
      return 'Photo';
    case 'rack_scan':
      return 'RackScan';
    case 'completed':
      return 'OrderComplete';
    default:
      break;
  }

  if (status === 'completed') {
    if (order.rack.code) {
      return 'OrderComplete';
    }
    if (photoTaken) {
      return 'RackScan';
    }
    return 'Photo';
  }

  if (status === 'picking') {
    if (!pickComplete) {
      return 'ActivePick';
    }
    return order.bag.code ? 'RackScan' : 'BagScan';
  }

  if (status === 'bag_scanned') {
    return 'OrderOverview';
  }

  if (status === 'received') {
    return 'OrderOverview';
  }

  return 'OrderReceived';
}
