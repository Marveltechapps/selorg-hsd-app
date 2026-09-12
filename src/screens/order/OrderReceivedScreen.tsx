import React from 'react';
import {StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {PrimaryButton} from '../../components/buttons';
import {OrderAssignedCard} from '../../components/cards';
import {useAppSelector} from '../../store/hooks';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const OrderReceivedScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const order = useAppSelector(s => s.pick.order);
  useRequireActiveOrder('OrderReceived');

  return (
    <Screen padded>
      <AppText preset="eyebrow" color={palette.accent} style={styles.eyebrow}>
        ● NEW ORDER ASSIGNED
      </AppText>
      <OrderAssignedCard order={order} />
      <StickyFooter bordered={false} style={styles.footer}>
        <PrimaryButton
          label="ACCEPT & START PICKING"
          size="lg"
          onPress={() => navigation.navigate('BagScan', {orderId: order.id})}
          testID="received-accept"
        />
      </StickyFooter>
    </Screen>
  );
};

const styles = StyleSheet.create({
  eyebrow: {marginBottom: 14},
  footer: {
    marginTop: 'auto',
    paddingHorizontal: 0,
    backgroundColor: 'transparent',
  },
});
