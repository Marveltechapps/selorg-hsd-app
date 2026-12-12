/**
 * PHI-05 / PHI-09 / NEW-05: HSD contract alignment for pickTime and completion mapping.
 */
import {mapCompletedOrder} from '../src/services/api/mappers';
import {rackApi} from '../src/services/api/rackApi';

describe('PHI-05 rack pickTime type', () => {
  it('accepts numeric pickTime in the rackApi scan params type', () => {
    const params: Parameters<typeof rackApi.scan>[0] = {
      qrCode: 'Rack-A1-Slot1',
      orderId: 'ORD-1',
      pickTime: 125,
    };
    expect(typeof params.pickTime).toBe('number');
    expect(params.pickTime).toBeGreaterThan(0);
  });
});

describe('PHI-09 / NEW-05 completed order mapping', () => {
  it('maps top-level units/lines from the backend contract', () => {
    const mapped = mapCompletedOrder({
      id: 'ORD-9',
      completedAt: '2026-10-28T10:00:00.000Z',
      assignedAt: '2026-10-28T09:50:00.000Z',
      units: 12,
      lines: 4,
      pickTimeSeconds: 340,
      rack: {code: 'Rack-A1-Slot2', rider: 'Ravi'},
    });
    expect(mapped.id).toBe('ORD-9');
    expect(mapped.units).toBe(12);
    expect(mapped.lines).toBe(4);
    expect(mapped.scannedUnits).toBeNull();
    expect(mapped.acceptedAt).toBe('2026-10-28T09:50:00.000Z');
    expect(mapped.rackCode).toBe('Rack-A1-Slot2');
  });

  it('does not crash when optional scanSummary/acceptedAt are missing', () => {
    const mapped = mapCompletedOrder({
      id: 'ORD-10',
      units: 0,
      lines: 0,
    });
    expect(mapped.units).toBe(0);
    expect(mapped.lines).toBe(0);
    expect(mapped.acceptedAt).toBeNull();
    expect(mapped.scannedUnits).toBeNull();
    expect(mapped.notFoundLines).toBe(0);
  });

  it('prefers authoritative top-level units over legacy scanSummary', () => {
    const mapped = mapCompletedOrder({
      id: 'ORD-11',
      units: 8,
      lines: 3,
      scanSummary: {units: 1, lines: 1, scannedUnits: 1},
    });
    expect(mapped.units).toBe(8);
    expect(mapped.lines).toBe(3);
  });

  it('NEW-05: without scanSummary scannedUnits is null', () => {
    const mapped = mapCompletedOrder({ id: 'ORD-12', units: 5, lines: 2 });
    expect(mapped.scannedUnits).toBeNull();
  });

  it('NEW-05: with scanSummary.scannedUnits = 3 maps to 3', () => {
    const mapped = mapCompletedOrder({
      id: 'ORD-13',
      units: 5,
      lines: 2,
      scanSummary: { scannedUnits: 3 },
    });
    expect(mapped.scannedUnits).toBe(3);
  });
});