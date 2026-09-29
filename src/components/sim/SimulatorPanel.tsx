import React from 'react';
import {Modal, Pressable, ScrollView, StyleSheet, View} from 'react-native';
import {AppText} from '../common/AppText';
import {SimButton, SimGroup} from './SimPrimitives';
import {useSimulator} from '../../hooks/useSimulator';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {palette, radius} from '../../theme';

export const SimulatorPanel: React.FC = () => {
  const sim = useSimulator();
  const {width, insets} = useResponsiveLayout();
  const panelWidth = Math.min(300, Math.max(260, width * 0.88));

  return (
    <Modal
      visible={sim.panelOpen}
      transparent
      animationType="slide"
      onRequestClose={sim.closePanel}>
      <View style={styles.fill}>
        <Pressable style={styles.scrim} onPress={sim.closePanel} />
        <View style={[styles.panel, {width: panelWidth, paddingBottom: 24 + insets.bottom}]}>
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={styles.header}>
              <View style={styles.dot} />
              <AppText size={14} weight="800" color={palette.white}>
                SIMULATOR
              </AppText>
              <Pressable onPress={sim.closePanel} hitSlop={10} style={styles.close}>
                <AppText size={18} color={palette.simTextDim}>
                  ✕
                </AppText>
              </Pressable>
            </View>
            <AppText size={11} color={palette.slate400} style={styles.desc}>
              Drive the prototype. Scan outcomes apply on the current scan screen.
            </AppText>

            <SimGroup title="SCAN OUTCOME">
              <View style={styles.grid2}>
                <SimButton label="✓ Good" tone="good" onPress={() => sim.simScan('success')} style={styles.half} testID="sim-good" />
                <SimButton label="✕ Invalid" tone="invalid" onPress={() => sim.simScan('error')} style={styles.half} testID="sim-invalid" />
                <SimButton label="⧉ Duplicate" tone="duplicate" onPress={() => sim.simScan('duplicate')} style={styles.half} testID="sim-duplicate" />
                <SimButton label="! Reject" tone="reject" onPress={() => sim.simScan('reject')} style={styles.half} testID="sim-reject" />
              </View>
            </SimGroup>

            <SimGroup title="SCAN MODE">
              <View style={styles.row}>
                <SimButton
                  label="Tap to scan"
                  tone={sim.scanMode === 'tap' ? 'active' : 'default'}
                  onPress={() => sim.setScanMode('tap')}
                  style={styles.flex}
                />
                <SimButton
                  label="Auto-cycle"
                  tone={sim.scanMode === 'auto' ? 'active' : 'default'}
                  onPress={() => sim.setScanMode('auto')}
                  style={styles.flex}
                />
              </View>
            </SimGroup>

            <SimGroup title="NETWORK & SYNC">
              <View style={styles.grid2}>
                <SimButton
                  label={sim.device.network === 'online' ? 'Go offline' : 'Go online'}
                  onPress={sim.toggleNetwork}
                  style={styles.half}
                />
                <SimButton label="Sync now" onPress={sim.syncNow} style={styles.half} />
                <SimButton label="Fail sync" onPress={sim.failSync} style={styles.half} />
                <SimButton label="+ Queue" onPress={sim.addPending} style={styles.half} />
              </View>
            </SimGroup>

            <SimGroup title="DEVICE STATE">
              <View style={styles.grid2}>
                <SimButton label="Low battery" onPress={sim.toggleLowBattery} style={styles.half} />
                <SimButton
                  label={sim.device.scannerAvailable ? 'Scanner off' : 'Scanner on'}
                  onPress={sim.toggleScanner}
                  style={styles.half}
                />
                <SimButton label="Expire session" onPress={sim.expireSession} style={styles.full} />
              </View>
            </SimGroup>

            <SimGroup title="JUMP TO SCREEN">
              <View style={styles.grid2}>
                <SimButton label="Home" onPress={sim.jumpHome} style={styles.half} />
                <SimButton label="Bag scan" onPress={sim.jumpBag} style={styles.half} />
                <SimButton label="Active pick" onPress={sim.jumpPick} style={styles.half} />
                <SimButton label="Rack scan" onPress={sim.jumpRack} style={styles.half} />
              </View>
            </SimGroup>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fill: {flex: 1, flexDirection: 'row', justifyContent: 'flex-end'},
  scrim: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,15,25,0.5)'},
  panel: {
    backgroundColor: palette.statusStrip,
    paddingHorizontal: 20,
    paddingTop: 56,
    borderTopLeftRadius: radius.xl4,
    borderBottomLeftRadius: radius.xl4,
  },
  header: {flexDirection: 'row', alignItems: 'center', gap: 8},
  dot: {width: 8, height: 8, borderRadius: 4, backgroundColor: palette.accent},
  close: {marginLeft: 'auto'},
  desc: {marginTop: 4, lineHeight: 15},
  grid2: {flexDirection: 'row', flexWrap: 'wrap', gap: 8},
  row: {flexDirection: 'row', gap: 8},
  half: {width: '47%'},
  full: {width: '100%'},
  flex: {flex: 1},
});
