import React, {useEffect, useState} from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {BottomSheet} from './BottomSheet';
import {AppText} from '../common/AppText';
import {PrimaryButton, SecondaryButton} from '../buttons';
import {TextField} from '../inputs';
import {pickApi} from '../../services/api';
import {scanRunner} from '../../services/scan/scanRunner';
import {useAppDispatch, useAppSelector} from '../../store/hooks';
import {pickActions} from '../../store/slices/pickSlice';
import {selectCurrentItem} from '../../store/selectors';
import {PICK_ISSUE_TYPES, validatePickIssue, type PickIssueTypeValue} from '../../utils';
import {palette, radius} from '../../theme';

interface ReportIssueSheetProps {
  visible: boolean;
  onDismiss: () => void;
}

const NOTES_MAX = 500;

export const ReportIssueSheet: React.FC<ReportIssueSheetProps> = ({visible, onDismiss}) => {
  const dispatch = useAppDispatch();
  const orderId = useAppSelector(s => s.pick.order.id);
  const item = useAppSelector(selectCurrentItem);
  const deviceId = useAppSelector(s => s.auth.operator?.deviceId || undefined);

  const [issueType, setIssueType] = useState<PickIssueTypeValue>(PICK_ISSUE_TYPES[0].value);
  const [notes, setNotes] = useState('');
  const [notesError, setNotesError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [attempted, setAttempted] = useState(false);

  useEffect(() => {
    if (!visible) {
      setIssueType(PICK_ISSUE_TYPES[0].value);
      setNotes('');
      setNotesError(null);
      setError(null);
      setSuccess(null);
      setSubmitting(false);
      setAttempted(false);
    }
  }, [visible]);

  const close = () => {
    if (submitting) {
      return;
    }
    onDismiss();
  };

  const onNotesChange = (t: string) => {
    const next = t.slice(0, NOTES_MAX);
    setNotes(next);
    setError(null);
    if (attempted) {
      setNotesError(
        next.length > NOTES_MAX ? `Notes must be ${NOTES_MAX} characters or fewer.` : null,
      );
    } else {
      setNotesError(null);
    }
  };

  const submit = async () => {
    if (submitting || success) {
      return;
    }
    setAttempted(true);
    const sku = (item?.sku || item?.crate || '').trim();
    const binId = (item?.bin || '').trim() || 'UNASSIGNED';
    const message = validatePickIssue({
      orderId,
      sku,
      binId,
      issueType,
      notes,
    });
    if (message) {
      if (message.toLowerCase().includes('notes')) {
        setNotesError(message);
        setError(null);
      } else {
        setNotesError(null);
        setError(message);
      }
      return;
    }
    setSubmitting(true);
    setError(null);
    setNotesError(null);
    try {
      const result = await pickApi.reportIssue({
        orderId,
        sku,
        binId,
        issueType,
        deviceId,
        notes: notes.trim() || undefined,
      });
      const next =
        result.nextAction === 'ALTERNATE_BIN' && result.binId
          ? `Use alternate bin ${result.binId}`
          : 'Issue reported. Skip this item.';
      setSuccess(next);
      if (result.nextAction === 'ALTERNATE_BIN' && result.binId) {
        dispatch(pickActions.patchCurrentItemBin(result.binId));
      } else {
        scanRunner.resolveLineFromIssue();
      }
      setTimeout(() => {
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
            onPress={() => {
              if (submitting || success) {
                return;
              }
              setIssueType(t.value);
              setError(null);
            }}
            style={[styles.type, issueType === t.value && styles.typeActive]}
            testID={`issue-type-${t.value}`}>
            <AppText
              size={13}
              weight="800"
              color={issueType === t.value ? palette.primaryText : palette.ink}>
              {t.label}
            </AppText>
          </Pressable>
        ))}
      </View>

      <TextField
        label="NOTES (OPTIONAL)"
        value={notes}
        onChangeText={onNotesChange}
        placeholder="What did you find?"
        maxLength={NOTES_MAX}
        editable={!submitting && !success}
        error={notesError}
        testID="issue-notes"
      />
      <AppText size={11} color={palette.inkTertiary} style={styles.counter}>
        {notes.length}/{NOTES_MAX}
      </AppText>

      {error ? (
        <AppText size={12} color={palette.danger} style={styles.msg}>
          {error}
        </AppText>
      ) : null}
      {success ? (
        <AppText size={12} color={palette.primaryText} style={styles.msg}>
          {success}
        </AppText>
      ) : null}

      <View style={styles.actions}>
        <SecondaryButton
          label="CANCEL"
          onPress={close}
          disabled={submitting}
          style={styles.cancel}
        />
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
  counter: {marginTop: 4},
  msg: {marginTop: 10},
  actions: {flexDirection: 'row', gap: 10, marginTop: 16},
  cancel: {flexBasis: '34%', minHeight: 54, justifyContent: 'center'},
  confirm: {flex: 1, minHeight: 54, justifyContent: 'center'},
});
