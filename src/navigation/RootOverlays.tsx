import React from 'react';
import {StyleSheet, View} from 'react-native';
import {ScanFeedbackOverlay} from '../components/feedback';
import {ManualEntrySheet, SessionExpiredModal} from '../components/modals';
import {SimulatorPanel, SimulatorFab} from '../components/sim';

/**
 * Global overlays that sit above the whole navigator — mirrors the prototype's
 * absolute-positioned feedback layer, manual sheet, session dialog and sim panel.
 */
export const RootOverlays: React.FC = () => (
  <View style={StyleSheet.absoluteFill} pointerEvents="box-none">
    <ScanFeedbackOverlay />
    <ManualEntrySheet />
    <SessionExpiredModal />
    {__DEV__ ? <SimulatorFab /> : null}
    {__DEV__ ? <SimulatorPanel /> : null}
  </View>
);
