import React from 'react';
import {View} from 'react-native';
import {palette} from '../../theme';

export const Divider: React.FC<{thickness?: number; color?: string}> = ({
  thickness = 1,
  color = palette.border,
}) => <View style={{height: thickness, backgroundColor: color, alignSelf: 'stretch'}} />;
