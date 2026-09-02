import {useAppSelector} from '../store/hooks';
import {mockOperator} from '../mock';

export function useProfile() {
  const operator = useAppSelector(s => s.auth.operator) ?? mockOperator;
  return {
    operator,
    rows: [
      {label: 'Device', value: operator.deviceId},
      {label: 'Darkstore', value: operator.darkstore},
      {label: 'Shift', value: operator.shift},
    ],
  };
}
