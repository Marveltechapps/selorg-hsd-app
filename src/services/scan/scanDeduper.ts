import {normalizeScanCode} from '../../utils/validators';

/** A code must be absent from the frame this long before the same value is accepted again. */
export const SCAN_REARM_GAP_MS = 900;

/**
 * Camera decoders fire many times per second for a code that stays in view.
 * A time-only throttle re-accepts a label that is simply held in frame once the
 * success banner clears (double-counting an item), so instead a value is only
 * re-accepted after it has left the frame. Detections are tracked even while
 * processing is paused so a code held in view during feedback is not replayed.
 */
export class ScanDeduper {
  private lastSeenValue = '';
  private lastSeenAt = 0;
  private lastAccepted = '';

  constructor(private readonly rearmGapMs = SCAN_REARM_GAP_MS) {}

  accept(raw: string, enabled: boolean, now: number = Date.now()): string | null {
    const value = normalizeScanCode(raw);
    if (!value) {
      return null;
    }
    const stillInFrame = value === this.lastSeenValue && now - this.lastSeenAt < this.rearmGapMs;
    this.lastSeenValue = value;
    this.lastSeenAt = now;
    if (!enabled) {
      return null;
    }
    if (stillInFrame && value === this.lastAccepted) {
      return null;
    }
    this.lastAccepted = value;
    return value;
  }

  reset() {
    this.lastSeenValue = '';
    this.lastSeenAt = 0;
    this.lastAccepted = '';
  }
}
