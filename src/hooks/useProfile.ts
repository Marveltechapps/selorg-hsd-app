import {useCallback, useRef, useState} from 'react';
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

export type ProfileFormFields = {
  name: string;
  email: string;
  mobile: string;
  warehouse: string;
  darkstore: string;
  deviceId: string;
};

export function profileFieldsFromSaved(
  operator: Operator,
  profile: UserProfile | null,
): ProfileFormFields {
  const deviceRaw = profile?.deviceId ?? operator.deviceId ?? '';
  return {
    name: (profile?.name ?? operator.name ?? '').trim(),
    email: (profile?.email ?? operator.email ?? '').trim(),
    mobile: String(profile?.mobile ?? operator.mobile ?? '')
      .replace(/\D/g, '')
      .slice(-10),
    warehouse: (profile?.warehouse ?? operator.warehouse ?? '').trim(),
    darkstore: (profile?.darkstore ?? operator.darkstore ?? '').trim(),
    deviceId: deviceRaw === 'N/A' ? '' : String(deviceRaw).trim(),
  };
}

export function useProfile() {
  const dispatch = useAppDispatch();
  const reduxOperator = useAppSelector(s => s.auth.operator) ?? mockOperator;
  const operatorRef = useRef(reduxOperator);
  operatorRef.current = reduxOperator;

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

  const refresh = useCallback(async (): Promise<UserProfile | null> => {
    if (config.USE_MOCK) {
      return null;
    }
    setLoading(true);
    setError(null);
    try {
      const next = await userApi.getProfile({sync: true});
      setProfile(next);
      await persistOperator(mapOperatorFromProfile(next, operatorRef.current));
      return next;
    } catch (e: any) {
      setError(e?.message ?? 'Could not load profile');
      return null;
    } finally {
      setLoading(false);
    }
  }, [persistOperator]);

  const save = useCallback(
    async (fields: ProfileFormFields): Promise<UserProfile | null> => {
      const message = validateProfileFields(fields);
      if (message) {
        setError(message);
        return null;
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
        await persistOperator(mapOperatorFromProfile(next, operatorRef.current));
        return next;
      } catch (e: any) {
        // Do not touch persisted operator / profile on failure.
        setError(e?.message ?? 'Could not save profile');
        return null;
      } finally {
        setSaving(false);
      }
    },
    [persistOperator],
  );

  const viewRows = [
    {label: 'Name', value: reduxOperator.name || '—'},
    {
      label: 'Email',
      value: (profile?.email ?? reduxOperator.email)?.trim() || '—',
    },
    {
      label: 'Mobile',
      value: reduxOperator.phone || reduxOperator.mobile || '—',
    },
    {
      label: 'Warehouse',
      value: (profile?.warehouse ?? reduxOperator.warehouse)?.trim() || '—',
    },
    {label: 'Darkstore', value: reduxOperator.darkstore || '—'},
    {label: 'Device', value: reduxOperator.deviceId || '—'},
    {label: 'Shift', value: reduxOperator.shift || '—'},
    {label: 'Role', value: reduxOperator.role || '—'},
  ];

  return {
    operator: reduxOperator,
    profile,
    rows: viewRows,
    viewRows,
    loading,
    saving,
    error,
    setError,
    refresh,
    save,
    fieldsFromSaved: () => profileFieldsFromSaved(reduxOperator, profile),
  };
}
