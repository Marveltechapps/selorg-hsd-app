import React from 'react';
import {StyleSheet} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, FlexSpacer} from '../../components/common';
import {PrimaryButton} from '../../components/buttons';
import {OrderAssignedCard} from '../../components/cards';
import {useAppSelector} from '../../store/hooks';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const OrderReceivedScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const order = useAppSelector(s => s.pick.order);

  return (
    <Screen padded>
      <AppText preset="eyebrow" color={palette.accent} style={styles.eyebrow}>
        ● NEW ORDER ASSIGNED
      </AppText>
      <OrderAssignedCard order={order} />
      <FlexSpacer />
      <PrimaryButton
        label="ACCEPT & START PICKING"
        size="lg"
        onPress={() => navigation.navigate('BagScan')}
        testID="received-accept"
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  eyebrow: {marginBottom: 14},
});
