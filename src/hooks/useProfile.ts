import {useCallback, useEffect, useState} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {authActions} from '../store/slices/authSlice';
import {mockOperator} from '../mock';
import {userApi} from '../services/api/userApi';
import {mapOperatorFromProfile} from '../services/api/mappers';
import {config} from '../config/config';
import {validateProfileFields} from '../utils';
import {storageService} from '../services/storage/storageService';
import type {Operator} from '../types';
import type {UserProfile} from '../services/api/userApi';

export function useProfile() {
  const dispatch = useAppDispatch();
  const reduxOperator = useAppSelector(s => s.auth.operator) ?? mockOperator;
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persistOperator = useCallback(
    async (mapped: Operator) => {
      dispatch(authActions.setOperator(mapped));
      await storageService.setItem(storageService.KEYS.operator, mapped);
    },
    [dispatch],
  );

  const refresh = useCallback(async () => {
    if (config.USE_MOCK) {
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const next = await userApi.getProfile({sync: true});
      setProfile(next);
      await persistOperator(mapOperatorFromProfile(next, reduxOperator));
    } catch (e: any) {
      setError(e?.message ?? 'Could not load profile');
    } finally {
      setLoading(false);
    }
  }, [persistOperator, reduxOperator]);

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = useCallback(
    async (fields: {
      name: string;
      email: string;
      mobile: string;
      warehouse: string;
      darkstore: string;
      deviceId: string;
    }) => {
      const message = validateProfileFields(fields);
      if (message) {
        setError(message);
        return false;
      }
      setSaving(true);
      setError(null);
      try {
        const next = await userApi.updateProfile({
          name: fields.name.trim(),
          email: fields.email.trim() || undefined,
          mobile: fields.mobile.replace(/\D/g, '').slice(-10) || undefined,
          warehouse: fields.warehouse.trim() || undefined,
          darkstore: fields.darkstore.trim() || undefined,
          deviceId: fields.deviceId.trim() || undefined,
        });
        setProfile(next);
        await persistOperator(mapOperatorFromProfile(next, reduxOperator));
        return true;
      } catch (e: any) {
        setError(e?.message ?? 'Could not save profile');
        return false;
      } finally {
        setSaving(false);
      }
    },
    [persistOperator, reduxOperator],
  );

  const rows = [
    {label: 'Device', value: reduxOperator.deviceId},
    {label: 'Darkstore', value: reduxOperator.darkstore},
    {label: 'Shift', value: reduxOperator.shift},
  ];

  if (!config.USE_MOCK) {
    rows.push({label: 'Role', value: reduxOperator.role});
  }

  return {
    operator: reduxOperator,
    profile,
    rows,
    loading,
    saving,
    error,
    setError,
    refresh,
    save,
  };
}
