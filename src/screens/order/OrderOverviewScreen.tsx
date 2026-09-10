import React from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {BagLinkedChip, PickListRow} from '../../components/cards';
import {usePickSession} from '../../hooks';
import {useAppSelector} from '../../store/hooks';
import {selectOverviewItems} from '../../store/selectors';
import {palette} from '../../theme';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const OrderOverviewScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const order = useAppSelector(s => s.pick.order);
  const items = useAppSelector(selectOverviewItems);
  const error = useAppSelector(s => s.pick.error);
  const {startPicking} = usePickSession();

  const onStart = async () => {
    try {
      await startPicking();
      navigation.navigate('ActivePick');
    } catch {
      // Error is shown below
    }
  };

  return (
    <Screen>
      <SubHeader
        onBack={() => navigation.goBack()}
        orderId={order.id}
        right={
          <AppText size={12} weight="700" color={palette.accent}>
            BAG LINKED ✓
          </AppText>
        }
      />
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={items}
        keyExtractor={i => i.id}
        ListHeaderComponent={
          <View style={styles.header}>
            <BagLinkedChip text={`${order.bag.code} · ${order.bag.size} linked to order`} />
            <AppText size={13} weight="800" color={palette.inkSecondary} style={styles.label}>
              PICK LIST · {order.lines} LINES · {order.units} UNITS
            </AppText>
          </View>
        }
        renderItem={({item}) => (
          <PickListRow name={item.name} meta={item.meta} bin={item.bin} qty={item.qty} />
        )}
      />
      <View style={styles.footer}>
        {error ? (
          <AppText size={12} color={palette.danger} align="center">
            {error}
          </AppText>
        ) : null}
        <PrimaryButton
          label="START PICKING →"
          size="lg"
          onPress={onStart}
          testID="overview-start"
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  list: {flex: 1},
  listContent: {padding: 20, paddingTop: 16, gap: 12},
  header: {gap: 12},
  label: {letterSpacing: 0.5},
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 2,
    borderTopColor: palette.border,
  },
});
