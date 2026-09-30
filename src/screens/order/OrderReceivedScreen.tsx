import React, {useState} from 'react';
import {StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {OrderAssignedCard} from '../../components/cards';
import {useAppSelector} from '../../store/hooks';
import {usePickSession} from '../../hooks/usePickSession';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const OrderReceivedScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const order = useAppSelector(s => s.pick.order);
  const error = useAppSelector(s => s.pick.error);
  const {accept} = usePickSession();
  const [accepting, setAccepting] = useState(false);
  useRequireActiveOrder('OrderReceived');

  const onAccept = async () => {
    if (accepting) {
      return;
    }
    setAccepting(true);
    try {
      // The backend records the accept (and refuses it if the lease lapsed or
      // another order is in progress) before the flow moves on.
      await accept(order.id);
      navigation.navigate('OrderOverview', {orderId: order.id});
    } catch {
      // usePickSession surfaces the reason in pick.error.
    } finally {
      setAccepting(false);
    }
  };

  return (
    <Screen>
      <SubHeader
        title="New order"
        onBack={() => {
          if (navigation.canGoBack()) {
            navigation.goBack();
            return;
          }
          navigation.navigate('MainTabs');
        }}
      />
      <View style={styles.body}>
      <AppText preset="eyebrow" color={palette.accent} style={styles.eyebrow}>
        ● NEW ORDER ASSIGNED
      </AppText>
      <OrderAssignedCard order={order} />
      {error ? (
        <AppText size={12} color={palette.danger} align="center" style={styles.error}>
          {error}
        </AppText>
      ) : null}
      <StickyFooter bordered={false} style={styles.footer}>
        <PrimaryButton
          label={accepting ? 'ACCEPTING…' : 'ACCEPT & START PICKING'}
          size="lg"
          onPress={onAccept}
          disabled={accepting}
          testID="received-accept"
        />
      </StickyFooter>
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: {flex: 1, paddingHorizontal: 20, paddingTop: 16},
  eyebrow: {marginBottom: 14},
  error: {marginTop: 12},
  footer: {
    marginTop: 'auto',
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
});
