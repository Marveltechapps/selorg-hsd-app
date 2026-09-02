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
    meta: `${it.gram} · ${it.mrp}`,
    bin: it.bin,
    qty: it.qty,
  })),
);

export const selectCompletionItems = createSelector(
  [selectItems],
  (items): CompletionItem[] =>
    items.map((it, i) => ({
      name: it.name,
      status:
        i === items.length - 1
          ? 'Substitute suggested'
          : `Picked · ${it.qty} unit(s)`,
      icon: '✓',
      tag: 'OK',
    })),
);

export const selectPickComplete = (s: RootState) => s.pick.pickComplete;
