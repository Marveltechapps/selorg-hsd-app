import type {Task} from '../types';

export const mockTasks: Task[] = [
  {id: 'tsk-1', title: 'Sanitise scan station', sub: 'Start of shift', done: true},
  {id: 'tsk-2', title: 'Restock 25L bag rack', sub: 'Zone A', done: true},
  {id: 'tsk-3', title: 'Report crate CR-1183 damage', sub: 'Pending', done: false},
  {id: 'tsk-4', title: 'Battery swap at 15%', sub: 'When prompted', done: false},
];
