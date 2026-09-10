import React from 'react';
import {FlatList, StyleSheet, View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {SuccessHeader} from '../../components/headers';
import {PrimaryButton} from '../../components/buttons';
import {CompletionRow} from '../../components/cards';
import {usePickSession} from '../../hooks';
import {useAppSelector} from '../../store/hooks';
import {selectCompletionItems} from '../../store/selectors';
import {palette} from '../../theme';
import {Screen, AppText} from '../../components/common';
import type {MainStackParamList} from '../../types';

type Nav = NativeStackNavigationProp<MainStackParamList>;

export const CompletionScreen: React.FC = () => {
  const navigation = useNavigation<Nav>();
  const order = useAppSelector(s => s.pick.order);
  const items = useAppSelector(selectCompletionItems);
  const error = useAppSelector(s => s.pick.error);
  const {confirmToPhoto} = usePickSession();

  const onConfirm = async () => {
    try {
      await confirmToPhoto();
      navigation.navigate('Photo');
    } catch {
      // Error is shown below
    }
  };

  return (
    <Screen>
      <SuccessHeader
        title="✅ ALL ITEMS PICKED"
        subtitle={`${order.id} · ${order.units} / ${order.units} units in ${order.bag.code}`}
      />
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.listContent}
        data={items}
        keyExtractor={(_, i) => String(i)}
        renderItem={({item}) => <CompletionRow item={item} />}
      />
      <View style={styles.footer}>
        {error ? (
          <AppText size={12} color={palette.danger} align="center">
            {error}
          </AppText>
        ) : null}
        <PrimaryButton
          label="CONFIRM → BAG PHOTO"
          size="lg"
          onPress={onConfirm}
          testID="completion-confirm"
        />
      </View>
    </Screen>
  );
};

const styles = StyleSheet.create({
  list: {flex: 1},
  listContent: {padding: 20, paddingTop: 16, gap: 10},
  footer: {
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderTopWidth: 2,
    borderTopColor: palette.border,
  },
});
