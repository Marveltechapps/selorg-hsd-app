import React from 'react';
import {Pressable, StyleSheet, View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {tabBarSideInset, useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import type {BottomTabBarProps} from '@react-navigation/bottom-tabs';
import {AppText} from '../common/AppText';
import {palette} from '../../theme';

const GLYPH: Record<string, string> = {
  Home: '⌂',
  Tasks: '☑',
  Profile: '◔',
};

export const BottomNavBar: React.FC<BottomTabBarProps> = ({state, navigation}) => {
  const insets = useSafeAreaInsets();
  const layout = useResponsiveLayout();
  const side = tabBarSideInset(layout.width);

  return (
    <View style={[styles.bar, {paddingBottom: Math.max(8, insets.bottom), paddingLeft: Math.max(8, insets.left), paddingRight: Math.max(8, insets.right)}]}>
      <View style={[styles.tabs, side ? {marginHorizontal: side} : null]}>
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const color = focused ? palette.green700 : palette.inkTertiary;
        const onPress = () => {
          const event = navigation.emit({
            type: 'tabPress',
            target: route.key,
            canPreventDefault: true,
          });
          if (!focused && !event.defaultPrevented) {
            navigation.navigate(route.name);
          }
        };
        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={focused ? {selected: true} : {}}
            onPress={onPress}
            style={styles.tab}
            testID={`tab-${route.name}`}>
            <AppText size={20} color={color}>
              {GLYPH[route.name] ?? '•'}
            </AppText>
            <AppText size={10} weight="800" color={color} style={styles.label}>
              {route.name.toUpperCase()}
            </AppText>
          </Pressable>
        );
      })}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  bar: {
    backgroundColor: palette.card,
    borderTopWidth: 2,
    borderTopColor: palette.border,
    paddingTop: 8,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 8,
  },
  tab: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    paddingVertical: 8,
    borderRadius: 12,
    minHeight: 44,
    justifyContent: 'center',
  },
  label: {letterSpacing: 0.5},
});
