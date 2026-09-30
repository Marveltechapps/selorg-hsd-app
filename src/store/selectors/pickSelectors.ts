import {createSelector} from '@reduxjs/toolkit';
import type {RootState} from '../index';
import type {CompletionItem} from '../../types';

export const selectCurrentItem = (s: RootState) =>
  s.pick.items[s.pick.itemIndex] ?? s.pick.items[0];

export const selectRemainingCount = (s: RootState) =>
  s.pick.items.length - s.pick.itemIndex;

export const selectRemainingLabel = (s: RootState) =>
  `${selectRemainingCount(s)} items left`;

export const selectProgressRatio = (s: RootState) =>
  s.pick.totalUnits ? s.pick.scannedUnits / s.pick.totalUnits : 0;

export const selectProgressPercent = (s: RootState) =>
  `${Math.round(selectProgressRatio(s) * 100)}%`;

export const selectProgressLabel = (s: RootState) =>
  `${s.pick.scannedUnits}/${s.pick.totalUnits} units`;

export const selectItemPositionLabel = (s: RootState) =>
  `${s.pick.itemIndex + 1} of ${s.pick.items.length}`;

export const selectQtyLabel = (s: RootState) => {
  const item = selectCurrentItem(s);
  return `(${s.pick.scannedCount}/${item?.qty ?? 0})`;
};

const selectItems = (s: RootState) => s.pick.items;

export const selectOverviewItems = createSelector([selectItems], items =>
  items.map(it => ({
    id: it.id,
    name: it.name,
    meta: `${it.gram} · ${it.mrp}${it.barcode ? ` · ${it.barcode}` : ''}`,
    bin: it.bin,
    qty: it.qty,
    imageUrl: it.imageUrl,
  })),
);

function completionCopy(it: {status: string; qty: number; scannedQty?: number}): {
  status: string;
  icon: string;
  tag: string;
} {
  const picked = it.scannedQty ?? (it.status === 'scanned' || it.status === 'completed' ? it.qty : 0);
  if (it.status === 'substituted') {
    return {status: 'Substitute suggested', icon: '↻', tag: 'SUB'};
  }
  if (it.status === 'not_found') {
    return {status: 'Not found', icon: '✕', tag: 'SHORT'};
  }
  if (picked >= it.qty) {
    return {status: `Picked · ${picked} unit(s)`, icon: '✓', tag: 'OK'};
  }
  return {status: `Picked · ${picked} of ${it.qty}`, icon: '…', tag: 'OPEN'};
}

export const selectCompletionItems = createSelector(
  [selectItems],
  (items): CompletionItem[] =>
    items.map(it => {
      const copy = completionCopy(it);
      return {name: it.name, ...copy};
    }),
);

export const selectPickComplete = (s: RootState) => s.pick.pickComplete;
