import {useEffect, useState} from 'react';
import {useAppSelector} from '../store/hooks';
import {mockOperator} from '../mock';
import {userApi} from '../services/api/userApi';
import {config} from '../config/config';
import type {Operator} from '../types';

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function useProfile() {
  const reduxOperator = useAppSelector(s => s.auth.operator) ?? mockOperator;
  const [operator, setOperator] = useState<Operator>(reduxOperator);

  useEffect(() => {
    if (config.USE_MOCK) return;
    userApi.getProfile({sync: true}).then(profile => {
      setOperator(prev => ({
        ...prev,
        name: profile.name?.trim() || prev.name,
        deviceId: profile.deviceId ?? prev.deviceId,
        darkstore: profile.warehouse ?? prev.darkstore,
      }));
    }).catch(() => {});
  }, []);

  const rows = [
    {label: 'Device', value: operator.deviceId},
    {label: 'Darkstore', value: operator.darkstore},
    {label: 'Shift', value: operator.shift},
  ];

  if (!config.USE_MOCK) {
    rows.push({label: 'Role', value: capitalize(operator.role)});
  }

  return {operator, rows};
}
