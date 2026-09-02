import React from 'react';
import {View} from 'react-native';

export const FlexSpacer: React.FC = () => <View style={{flex: 1}} />;

export const Spacer: React.FC<{size?: number; horizontal?: boolean}> = ({
  size = 8,
  horizontal = false,
}) => <View style={horizontal ? {width: size} : {height: size}} />;
