import React, {useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {BottomSheet} from './BottomSheet';
import {AppText} from '../common/AppText';
import {PrimaryButton, SecondaryButton} from '../buttons';
import {TextField} from '../inputs';
import {pickApi} from '../../services/api';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {pickActions} from '../../store/slices/pickSlice';
import {selectCurrentItem} from '../../store/selectors';
import {PICK_ISSUE_TYPES, validatePickIssue, type PickIssueTypeValue} from '../../utils';
import {SEED} from '../../constants/config';
import {palette, radius} from '../../theme';

interface ReportIssueSheetProps {
  visible: boolean;
  onDismiss: () => void;
}

export const ReportIssueSheet: React.FC<ReportIssueSheetProps> = ({visible, onDismiss}) => {
  const dispatch = useAppDispatch();
  const orderId = useAppSelector(s => s.pick.order.id);
  const item = useAppSelector(selectCurrentItem);
  const deviceId = useAppSelector(s => s.auth.operator?.deviceId ?? SEED.deviceId);

  const [issueType, setIssueType] = useState<PickIssueTypeValue>(PICK_ISSUE_TYPES[0].value);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const reset = () => {
    setIssueType(PICK_ISSUE_TYPES[0].value);
    setNotes('');
    setError(null);
    setSuccess(null);
    setSubmitting(false);
  };

  const close = () => {
    if (submitting) {
      return;
    }
    reset();
    onDismiss();
  };

  const submit = async () => {
    if (submitting) {
      return;
    }
    const sku = (item?.sku || item?.crate || '').trim();
    const binId = (item?.bin || '').trim();
    const message = validatePickIssue({
      orderId,
      sku,
      binId,
      issueType,
      notes,
    });
    if (message) {
      setError(message);
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const result = await pickApi.reportIssue({
        orderId,
        sku,
        binId,
        issueType,
        deviceId,
        notes: notes.trim() || undefined,
      });
      const next = result.nextAction === 'ALTERNATE_BIN' && result.binId
        ? `Use alternate bin ${result.binId}`
        : 'Issue reported. Skip this item.';
      setSuccess(next);
      if (result.nextAction !== 'ALTERNATE_BIN') {
        dispatch(pickActions.markNotFound());
      }
      setTimeout(() => {
        reset();
        onDismiss();
      }, 900);
    } catch (e: any) {
      setError(e?.message ?? 'Could not report issue');
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet visible={visible} onDismiss={close}>
      <AppText size={20} weight="800">
        Report pick issue
      </AppText>
      <AppText size={13} color={palette.inkSecondary} style={styles.hint}>
        {item?.name ?? 'Current item'} · {item?.sku || item?.crate} · bin {item?.bin}
      </AppText>

      <View style={styles.types}>
        {PICK_ISSUE_TYPES.map(t => (
          <Pressable
            key={t.value}
            onPress={() => setIssueType(t.value)}
            style={[styles.type, issueType === t.value && styles.typeActive]}
            testID={`issue-type-${t.value}`}>
            <AppText
              size={13}
              weight="800"
              color={issueType === t.value ? palette.green700 : palette.ink}>
              {t.label}
            </AppText>
          </Pressable>
        ))}
      </View>

      <TextField
        label="NOTES (OPTIONAL)"
        value={notes}
        onChangeText={setNotes}
        placeholder="What did you find?"
        testID="issue-notes"
      />

      {error ? (
        <AppText size={12} color={palette.danger} style={styles.msg}>
          {error}
        </AppText>
      ) : null}
      {success ? (
        <AppText size={12} color={palette.green700} style={styles.msg}>
          {success}
        </AppText>
      ) : null}

      <View style={styles.actions}>
        <SecondaryButton label="CANCEL" onPress={close} style={styles.cancel} />
        <PrimaryButton
          label={submitting ? 'REPORTING…' : 'SUBMIT ISSUE'}
          onPress={submit}
          disabled={submitting || !!success}
          style={styles.confirm}
          testID="issue-submit"
        />
      </View>
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  hint: {marginTop: 4, marginBottom: 16},
  types: {flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12},
  type: {
    borderWidth: 2,
    borderColor: palette.border,
    borderRadius: radius.lg,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: palette.card,
  },
  typeActive: {borderColor: palette.green700, backgroundColor: palette.greenTint06},
  msg: {marginTop: 10},
  actions: {flexDirection: 'row', gap: 10, marginTop: 16},
  cancel: {flexBasis: '34%', height: 54},
  confirm: {flex: 1, height: 54},
});
