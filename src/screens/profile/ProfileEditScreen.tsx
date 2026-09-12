import React, {useCallback, useEffect, useRef, useState} from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {AppText, StickyFooter} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton, SecondaryButton} from '../../components/buttons';
import {TextField} from '../../components/inputs';
import {
  profileFieldsFromSaved,
  useProfile,
  type ProfileFormFields,
} from '../../hooks/useProfile';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {validateProfileFieldErrors} from '../../utils';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;
type Mode = 'edit' | 'success';
type FieldKey = keyof ProfileFormFields;

export const ProfileEditScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const {contentStyle} = useResponsiveLayout();
  const {operator, profile, save, saving, loading, error, setError, refresh} = useProfile();

  const [mode, setMode] = useState<Mode>('edit');
  const [savedSnapshot, setSavedSnapshot] = useState<ProfileFormFields>(() =>
    profileFieldsFromSaved(operator, profile),
  );
  const [draft, setDraft] = useState<ProfileFormFields>(() =>
    profileFieldsFromSaved(operator, profile),
  );
  const [fieldErrors, setFieldErrors] = useState<Partial<Record<FieldKey, string>>>({});
  const [attempted, setAttempted] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const mountOnce = useRef(false);

  const applySaved = useCallback((fields: ProfileFormFields) => {
    setSavedSnapshot(fields);
    setDraft(fields);
    setFieldErrors({});
    setAttempted(false);
    setError(null);
  }, [setError]);

  // Load actual backend profile when entering the edit screen.
  useEffect(() => {
    if (mountOnce.current) {
      return;
    }
    mountOnce.current = true;
    let cancelled = false;
    (async () => {
      const remote = await refresh();
      if (cancelled) {
        return;
      }
      if (remote) {
        const fields = profileFieldsFromSaved(operator, remote);
        const next: ProfileFormFields = {
          name: (remote.name ?? fields.name).trim(),
          email: (remote.email ?? fields.email ?? '').trim(),
          mobile: String(remote.mobile ?? fields.mobile ?? '')
            .replace(/\D/g, '')
            .slice(-10),
          warehouse: (remote.warehouse ?? fields.warehouse ?? '').trim(),
          darkstore: (remote.darkstore ?? fields.darkstore ?? '').trim(),
          deviceId:
            remote.deviceId && remote.deviceId !== 'N/A'
              ? String(remote.deviceId).trim()
              : fields.deviceId,
        };
        applySaved(next);
        setLoadError(null);
        setHydrated(true);
        return;
      }
      // Fallback: last locally saved operator — never invent dummy values.
      applySaved(profileFieldsFromSaved(operator, profile));
      setLoadError('Could not refresh profile from server. Showing last saved values.');
      setHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
    // Intentionally once on mount — cancel/edit use snapshot thereafter.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const onChange = (key: FieldKey, value: string) => {
    if (mode !== 'edit' || saving) {
      return;
    }
    setError(null);
    const normalized =
      key === 'mobile' ? value.replace(/\D/g, '').slice(0, 10) : value;
    const next = {...draft, [key]: normalized};
    setDraft(next);
    if (attempted) {
      setFieldErrors(validateProfileFieldErrors(next));
    }
  };

  const cancelEdit = () => {
    if (saving) {
      return;
    }
    // Restore draft from last successful saved snapshot — never write draft to storage.
    applySaved(savedSnapshot);
    if (mode === 'success') {
      // Already in success VIEW; cancel is a no-op restore.
      return;
    }
    navigation.goBack();
  };

  const startEdit = () => {
    if (saving) {
      return;
    }
    applySaved(savedSnapshot);
    setMode('edit');
  };

  const onConfirmSave = async () => {
    if (mode !== 'edit' || saving) {
      return;
    }
    setAttempted(true);
    const errors = validateProfileFieldErrors(draft);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) {
      return;
    }
    const updated = await save(draft);
    if (!updated) {
      // Failed update: keep existing savedSnapshot; draft stays for correction.
      return;
    }
    const next = profileFieldsFromSaved(operator, updated);
    const confirmed: ProfileFormFields = {
      name: (updated.name ?? next.name).trim(),
      email: (updated.email ?? next.email ?? '').trim(),
      mobile: String(updated.mobile ?? next.mobile ?? '')
        .replace(/\D/g, '')
        .slice(-10),
      warehouse: (updated.warehouse ?? next.warehouse ?? '').trim(),
      darkstore: (updated.darkstore ?? next.darkstore ?? '').trim(),
      deviceId:
        updated.deviceId && updated.deviceId !== 'N/A'
          ? String(updated.deviceId).trim()
          : next.deviceId,
    };
    applySaved(confirmed);
    setMode('success');
  };

  const readOnly = mode === 'success' || saving || loading;
  const title = mode === 'success' ? 'Profile saved' : 'Edit profile';

  return (
    <View style={styles.root}>
      <SubHeader
        onBack={saving ? undefined : mode === 'edit' ? cancelEdit : () => navigation.goBack()}
        title={title}
      />
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={styles.flex}
          contentContainerStyle={[styles.scroll, contentStyle]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          showsVerticalScrollIndicator={false}>
          {!hydrated || loading ? (
            <AppText size={13} color={palette.inkSecondary}>
              Loading saved profile…
            </AppText>
          ) : null}

          {mode === 'success' ? (
            <AppText size={13} color={palette.green700} weight="700" style={styles.banner}>
              Changes saved. Tap EDIT to make further updates.
            </AppText>
          ) : null}

          {loadError && mode === 'edit' ? (
            <View style={styles.loadFail}>
              <AppText size={12} color={palette.inkSecondary}>
                {loadError}
              </AppText>
              <SecondaryButton
                label="RETRY"
                onPress={async () => {
                  setLoadError(null);
                  const remote = await refresh();
                  if (remote) {
                    applySaved({
                      name: (remote.name ?? '').trim(),
                      email: (remote.email ?? '').trim(),
                      mobile: String(remote.mobile ?? '')
                        .replace(/\D/g, '')
                        .slice(-10),
                      warehouse: (remote.warehouse ?? '').trim(),
                      darkstore: (remote.darkstore ?? '').trim(),
                      deviceId:
                        remote.deviceId && remote.deviceId !== 'N/A'
                          ? String(remote.deviceId).trim()
                          : '',
                    });
                    setHydrated(true);
                  } else {
                    setLoadError(
                      'Could not refresh profile from server. Showing last saved values.',
                    );
                  }
                }}
                disabled={loading || saving}
                testID="profile-edit-load-retry"
              />
            </View>
          ) : null}

          <TextField
            label="NAME"
            value={draft.name}
            onChangeText={t => onChange('name', t)}
            maxLength={80}
            returnKeyType="next"
            editable={!readOnly}
            error={mode === 'edit' ? fieldErrors.name : null}
            testID="profile-name"
          />
          <TextField
            label="EMAIL"
            value={draft.email}
            onChangeText={t => onChange('email', t)}
            keyboardType="email-address"
            autoCapitalize="none"
            maxLength={60}
            returnKeyType="next"
            editable={!readOnly}
            error={mode === 'edit' ? fieldErrors.email : null}
            testID="profile-email"
          />
          <TextField
            label="MOBILE"
            value={draft.mobile}
            onChangeText={t => onChange('mobile', t)}
            keyboardType="number-pad"
            maxLength={10}
            returnKeyType="next"
            editable={!readOnly}
            error={mode === 'edit' ? fieldErrors.mobile : null}
            testID="profile-mobile"
          />
          <TextField
            label="WAREHOUSE"
            value={draft.warehouse}
            onChangeText={t => onChange('warehouse', t)}
            maxLength={128}
            returnKeyType="next"
            editable={!readOnly}
            error={mode === 'edit' ? fieldErrors.warehouse : null}
            testID="profile-warehouse"
          />
          <TextField
            label="DARKSTORE"
            value={draft.darkstore}
            onChangeText={t => onChange('darkstore', t)}
            maxLength={128}
            returnKeyType="next"
            editable={!readOnly}
            error={mode === 'edit' ? fieldErrors.darkstore : null}
            testID="profile-darkstore"
          />
          <TextField
            label="DEVICE ID"
            value={draft.deviceId}
            onChangeText={t => onChange('deviceId', t)}
            maxLength={128}
            returnKeyType="done"
            onSubmitEditing={mode === 'edit' ? onConfirmSave : undefined}
            editable={!readOnly}
            error={mode === 'edit' ? fieldErrors.deviceId : null}
            testID="profile-device"
          />

          {error && mode === 'edit' && Object.keys(fieldErrors).length === 0 ? (
            <AppText size={12} color={palette.danger}>
              {error}
            </AppText>
          ) : null}
        </ScrollView>

        <StickyFooter>
          <View style={[styles.footerInner, contentStyle]}>
            {mode === 'edit' ? (
              <View style={styles.footerRow}>
                <SecondaryButton
                  label="CANCEL"
                  onPress={cancelEdit}
                  disabled={saving}
                  style={styles.cancel}
                  testID="profile-cancel"
                />
                <PrimaryButton
                  label={saving ? 'SAVING…' : 'SAVE PROFILE'}
                  onPress={onConfirmSave}
                  disabled={saving || loading}
                  size="lg"
                  style={styles.save}
                  testID="profile-save"
                />
              </View>
            ) : (
              <View style={styles.footerRow}>
                <SecondaryButton
                  label="DONE"
                  onPress={() => navigation.goBack()}
                  style={styles.cancel}
                  testID="profile-done"
                />
                <PrimaryButton
                  label="EDIT"
                  onPress={startEdit}
                  size="lg"
                  style={styles.save}
                  testID="profile-edit-again"
                />
              </View>
            )}
          </View>
        </StickyFooter>
      </KeyboardAvoidingView>
    </View>
  );
};

const styles = StyleSheet.create({
  root: {flex: 1, backgroundColor: palette.screen},
  flex: {flex: 1},
  scroll: {paddingHorizontal: 20, paddingVertical: 16, gap: 12},
  banner: {marginBottom: 4},
  loadFail: {gap: 8, marginBottom: 4},
  footerInner: {width: '100%'},
  footerRow: {flexDirection: 'row', gap: 10, width: '100%'},
  cancel: {flexBasis: '34%', minHeight: 54, justifyContent: 'center'},
  save: {flex: 1, minHeight: 54},
});
