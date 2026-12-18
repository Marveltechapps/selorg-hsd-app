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
 * Happy path: accept → route → pick → photo → handover.
 * Bag ID scan is not part of the device flow.
 */
function afterPick(photoTaken: boolean): ResumePickRoute {
  return photoTaken ? 'RackScan' : 'Photo';
}

export function resolveResumePickRoute(input: ResumePickInput): ResumePickRoute {
  const {order, pickComplete, photoTaken} = input;
  const status = order.status;

  switch (order.currentStep) {
    case 'assigned':
      return 'OrderReceived';
    case 'bag_scan':
      if (pickComplete) {
        return afterPick(photoTaken);
      }
      if (status === 'picking') {
        return 'ActivePick';
      }
      if (status === 'received' || status === 'bag_scanned') {
        return 'OrderOverview';
      }
      return 'OrderReceived';
    case 'product_scan':
      if (status === 'bag_scanned') {
        return 'OrderOverview';
      }
      return pickComplete ? afterPick(photoTaken) : 'ActivePick';
    case 'photo':
      return 'Photo';
    case 'rack_scan':
      // A pick-complete payload used to say rack_scan before any photo existed.
      // Stay on the photo until this session has one, unless the order is already past it.
      if (!photoTaken && status !== 'completed') {
        return 'Photo';
      }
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
    return afterPick(photoTaken);
  }

  if (status === 'bag_scanned') {
    return 'OrderOverview';
  }

  if (status === 'received') {
    return 'OrderOverview';
  }

  return 'OrderReceived';
}
