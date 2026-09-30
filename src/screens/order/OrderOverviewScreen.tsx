import React, {useState} from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {Screen, AppText, StickyFooter} from '../../components/common';
import {SubHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {BagLinkedChip, PickListRow} from '../../components/cards';
import {usePickSession} from '../../hooks';
import {useRequireActiveOrder} from '../../hooks/useRequireActiveOrder';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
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
  const [starting, setStarting] = useState(false);
  const {contentStyle} = useResponsiveLayout();
  useRequireActiveOrder('OrderOverview');

  const onStart = async () => {
    if (starting) {
      return;
    }
    setStarting(true);
    try {
      await startPicking();
      navigation.navigate('ActivePick', {orderId: order.id});
    } catch {
      // Error is shown below
    } finally {
      setStarting(false);
    }
  };

  return (
    <Screen constrain={false}>
      <SubHeader
        onBack={starting ? undefined : () => navigation.goBack()}
        orderId={order.id}
        right={
          <AppText size={12} weight="700" color={palette.accent} numberOfLines={1}>
            {order.bag.code ? 'CONTAINER LINKED' : 'PICK ROUTE'}
          </AppText>
        }
      />
      <FlatList
        style={styles.list}
        contentContainerStyle={[styles.listContent, contentStyle]}
        data={items}
        keyExtractor={i => i.id}
        ListHeaderComponent={
          <View style={styles.header}>
            {order.bag.code ? (
              <BagLinkedChip text={`${order.bag.code} · ${order.bag.size} linked to order`} />
            ) : (
              <AppText size={13} color={palette.inkSecondary}>
                Walk the locations in order, then hand the order to packing.
              </AppText>
            )}
            <AppText size={13} weight="800" color={palette.inkSecondary} style={styles.label}>
              PICK LIST · {order.lines} LINES · {order.units} UNITS
            </AppText>
          </View>
        }
        renderItem={({item}) => (
          <PickListRow name={item.name} meta={item.meta} bin={item.bin} qty={item.qty} imageUrl={item.imageUrl} />
        )}
      />
      <StickyFooter>
        <View style={contentStyle}>
          {error ? (
            <AppText size={12} color={palette.danger} align="center" style={styles.error}>
              {error}
            </AppText>
          ) : null}
          <PrimaryButton
            label={starting ? 'STARTING…' : 'START PICKING →'}
            size="lg"
            disabled={starting}
            onPress={onStart}
            testID="overview-start"
          />
        </View>
      </StickyFooter>
    </Screen>
  );
};

const styles = StyleSheet.create({
  list: {flex: 1},
  listContent: {padding: 20, paddingTop: 16, gap: 12, width: '100%'},
  header: {gap: 12},
  label: {letterSpacing: 0.5},
  error: {marginBottom: 8},
});
