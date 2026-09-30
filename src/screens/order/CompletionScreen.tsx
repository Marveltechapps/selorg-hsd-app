import React, {useState} from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {SuccessHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {CompletionRow} from '../../components/cards';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {usePickSession} from '../../hooks';
import {useLockHardwareBack} from '../../hooks/useLockHardwareBack';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {useAppSelector} from '../../store/hooks';
import {selectCompletionItems} from '../../store/selectors';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const CompletionScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const order = useAppSelector(s => s.pick.order);
  const items = useAppSelector(selectCompletionItems);
  const error = useAppSelector(s => s.pick.error);
  const {confirmToPhoto} = usePickSession();
  const {allowLeave} = useLockHardwareBack();
  const [confirming, setConfirming] = useState(false);
  const {contentStyle} = useResponsiveLayout();
  useRequireActiveOrder('Completion');

  const goBack = () => {
    if (confirming) {
      return;
    }
    allowLeave();
    if (navigation.canGoBack()) {
      navigation.goBack();
    }
  };

  const onConfirm = async () => {
    if (confirming) {
      return;
    }
    setConfirming(true);
    try {
      await confirmToPhoto();
      allowLeave();
      navigation.navigate('RackScan', {orderId: order.id});
    } catch {
      // Error is shown below
    } finally {
      setConfirming(false);
    }
  };

  return (
    <Screen constrain={false}>
      <SuccessHeader
        onBack={goBack}
        title="✅ PICK SUMMARY"
        subtitle={`${order.id} · ${order.units} units · confirm before handover`}
      />
      <FlatList
        style={styles.list}
        contentContainerStyle={[styles.listContent, contentStyle]}
        data={items}
        keyExtractor={(_, i) => String(i)}
        renderItem={({item}) => <CompletionRow item={item} />}
      />
      <StickyFooter>
        <View style={contentStyle}>
          {error ? (
            <AppText size={12} color={palette.danger} align="center" style={styles.error}>
              {error}
            </AppText>
          ) : null}
          <PrimaryButton
            label={confirming ? 'CONFIRMING…' : 'CONFIRM → HANDOVER'}
            size="lg"
            disabled={confirming}
            onPress={onConfirm}
            testID="completion-confirm"
          />
        </View>
      </StickyFooter>
    </Screen>
  );
};

const styles = StyleSheet.create({
  list: {flex: 1},
  listContent: {padding: 20, paddingTop: 16, gap: 10, width: '100%'},
  error: {marginBottom: 8},
});
