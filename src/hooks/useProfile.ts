import {useCallback, useRef, useState} from 'react';
import {useAppDispatch, useAppSelector} from '../store/hooks';
import {authActions} from '../store/slices/authSlice';
import {userApi} from '../services/api/userApi';
import {assertPickerProfile, mapOperatorFromProfile} from '../services/api/mappers';
import {validateProfileFieldErrors} from '../utils';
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

/** Owned by the Picker account; shown read-only on HSD. */
export const IDENTITY_FIELDS = ['name', 'email', 'mobile'] as const;

/**
 * Rendered only while signing out / before the session is hydrated. Blank on
 * purpose: HSD never shows an identity that did not come from the backend.
 */
const NO_OPERATOR: Operator = {
  id: '',
  name: '',
  initials: '',
  phone: '',
  role: '',
  zone: '',
  deviceId: '',
  darkstore: '',
  shift: '',
  todayComplete: 0,
  accuracy: '',
  avgTime: '',
  email: '',
  warehouse: '',
  mobile: '',
};

export function profileFieldsFromSaved(
  operator: Operator,
  profile: UserProfile | null,
): ProfileFormFields {
  const source = profile && profile.id === operator.id ? profile : null;
  const deviceRaw = source ? source.deviceId ?? '' : operator.deviceId ?? '';
  return {
    name: (source ? source.name ?? '' : operator.name ?? '').trim(),
    email: (source ? source.email ?? '' : operator.email ?? '').trim(),
    mobile: String(source ? source.mobile ?? '' : operator.mobile ?? '')
      .replace(/\D/g, '')
      .slice(-10),
    warehouse: (source ? source.warehouse ?? '' : operator.warehouse ?? '').trim(),
    darkstore: (source ? source.darkstore ?? '' : operator.darkstore ?? '').trim(),
    deviceId: deviceRaw === 'N/A' ? '' : String(deviceRaw).trim(),
  };
}

/** Validation for the fields the operator can actually change on HSD. */
export function validateEditableProfileFields(
  fields: ProfileFormFields,
): Partial<Record<keyof ProfileFormFields, string>> {
  const errors: Partial<Record<keyof ProfileFormFields, string>> =
    validateProfileFieldErrors(fields);
  IDENTITY_FIELDS.forEach(key => {
    delete errors[key];
  });
  return errors;
}

export function useProfile() {
  const dispatch = useAppDispatch();
  const authOperator = useAppSelector(s => s.auth.operator);
  const operator = authOperator ?? NO_OPERATOR;
  const operatorRef = useRef(authOperator);
  operatorRef.current = authOperator;

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persistOperator = useCallback(
    async (next: UserProfile) => {
      assertPickerProfile(next);
      const mapped = mapOperatorFromProfile(next, operatorRef.current);
      dispatch(authActions.setOperator(mapped));
      await storageService.setItem(storageService.KEYS.operator, mapped);
    },
    [dispatch],
  );

  const refresh = useCallback(async (): Promise<UserProfile | null> => {
    setLoading(true);
    setError(null);
    try {
      const next = await userApi.getProfile({sync: true});
      await persistOperator(next);
      setProfile(next);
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
      const errors = validateEditableProfileFields(fields);
      const message = Object.values(errors).find(Boolean);
      if (message) {
        setError(message);
        return null;
      }
      setSaving(true);
      setError(null);
      try {
        const next = await userApi.updateProfile({
          warehouse: fields.warehouse.trim() || undefined,
          darkstore: fields.darkstore.trim() || undefined,
          deviceId: fields.deviceId.trim() || undefined,
        });
        await persistOperator(next);
        setProfile(next);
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
    {label: 'Name', value: operator.name || '—'},
    {label: 'Email', value: operator.email?.trim() || '—'},
    {label: 'Mobile', value: operator.phone || '—'},
    {label: 'Warehouse', value: operator.warehouse?.trim() || '—'},
    {label: 'Darkstore', value: operator.darkstore || '—'},
    {label: 'Device', value: operator.deviceId || '—'},
    {label: 'Shift', value: operator.shift || '—'},
    {label: 'Role', value: operator.role || '—'},
  ];

  return {
    operator,
    profile,
    rows: viewRows,
    viewRows,
    loading,
    saving,
    error,
    setError,
    refresh,
    save,
    fieldsFromSaved: () => profileFieldsFromSaved(operator, profile),
  };
}
