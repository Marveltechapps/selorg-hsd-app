import React, {useEffect, useRef, useState} from 'react';
import {
  Animated,
  Easing,
  LayoutChangeEvent,
  Pressable,
  StyleProp,
  StyleSheet,
  View,
  ViewStyle,
} from 'react-native';
import {AppText} from '../common/AppText';
import {LiveCamera, type CameraState} from '../camera/LiveCamera';
import type {CodeType} from 'react-native-vision-camera';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {palette, radius, fontFamily, keyframes} from '../../theme';

interface ScannerViewportProps {
  scanning: boolean;
  onPress: () => void;
  scanningLabel: string;
  idleLabel: string;
  size?: 'lg' | 'sm';
  style?: StyleProp<ViewStyle>;
  testID?: string;
  live?: boolean;
  torchOn?: boolean;
  codeScannerActive?: boolean;
  onCodeScanned?: (value: string, type?: string) => void;
  onCameraState?: (state: CameraState) => void;
  /** Symbologies the camera should decode. Rack handover uses linear barcodes only. */
  codeTypes?: CodeType[];
}

export const ScannerViewport: React.FC<ScannerViewportProps> = ({
  scanning,
  onPress,
  scanningLabel,
  idleLabel,
  size = 'lg',
  style,
  testID,
  live = true,
  torchOn = false,
  codeScannerActive = true,
  onCodeScanned,
  onCameraState,
  codeTypes,
}) => {
  const {isLandscape, isCompactHeight, height} = useResponsiveLayout();
  const laser = useRef(new Animated.Value(0)).current;
  const smHeight = isLandscape
    ? Math.max(120, Math.min(160, height * 0.42))
    : isCompactHeight
      ? 140
      : 168;
  const [vpHeight, setVpHeight] = useState(size === 'sm' ? smHeight : 320);

  useEffect(() => {
    if (!scanning) {
      laser.stopAnimation();
      laser.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(laser, {
          toValue: 1,
          duration: keyframes.laser / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
        Animated.timing(laser, {
          toValue: 0,
          duration: keyframes.laser / 2,
          easing: Easing.inOut(Easing.ease),
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [scanning, laser]);

  const onLayout = (e: LayoutChangeEvent) => {
    const h = e.nativeEvent.layout.height;
    if (h > 0 && Math.abs(h - vpHeight) > 1) {
      setVpHeight(h);
    }
  };

  const bracket = size === 'lg' ? 44 : 32;
  const inset = size === 'lg' ? 22 : 14;
  const bw = size === 'lg' ? 5 : 4;

  const translateY = laser.interpolate({
    inputRange: [0, 1],
    outputRange: [inset + 6, Math.max(inset + 12, vpHeight - inset - 12)],
  });

  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={scanning ? scanningLabel : idleLabel}
      onPress={onPress}
      onLayout={onLayout}
      style={[
        styles.root,
        size === 'sm' && [styles.sm, {height: smHeight}],
        style,
      ]}>
      {live ? (
        <LiveCamera
          torchOn={torchOn}
          enableCodeScanner
          codeScannerActive={codeScannerActive}
          onCodeScanned={onCodeScanned}
          onStateChange={onCameraState}
          codeTypes={codeTypes}
        />
      ) : null}

      {/* Dim so the live preview stays visible while guides remain readable */}
      <View pointerEvents="none" style={styles.dim} />

      {/* corner brackets */}
      <View
        pointerEvents="none"
        style={[
          styles.corner,
          {
            top: inset,
            left: inset,
            width: bracket,
            height: bracket,
            borderTopWidth: bw,
            borderLeftWidth: bw,
            borderTopLeftRadius: 16,
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.corner,
          {
            top: inset,
            right: inset,
            width: bracket,
            height: bracket,
            borderTopWidth: bw,
            borderRightWidth: bw,
            borderTopRightRadius: 16,
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.corner,
          {
            bottom: inset,
            left: inset,
            width: bracket,
            height: bracket,
            borderBottomWidth: bw,
            borderLeftWidth: bw,
            borderBottomLeftRadius: 16,
          },
        ]}
      />
      <View
        pointerEvents="none"
        style={[
          styles.corner,
          {
            bottom: inset,
            right: inset,
            width: bracket,
            height: bracket,
            borderBottomWidth: bw,
            borderRightWidth: bw,
            borderBottomRightRadius: 16,
          },
        ]}
      />

      {scanning ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={[styles.laser, {transform: [{translateY}]}]}
          />
          <AppText
            size={size === 'lg' ? 15 : 13}
            color={palette.accent}
            style={styles.scanningText}>
            {scanningLabel}
          </AppText>
        </>
      ) : (
        <View pointerEvents="none" style={styles.idle}>
          <AppText size={size === 'lg' ? 44 : 32} color={palette.slate500}>
            ▢
          </AppText>
          <AppText size={size === 'lg' ? 13 : 12} color={palette.slate400} style={styles.idleText}>
            {idleLabel}
          </AppText>
        </View>
      )}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  root: {
    flex: 1,
    minHeight: 0,
    borderRadius: radius.xl4,
    backgroundColor: palette.viewport,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sm: {flex: 0, borderRadius: radius.xl2},
  dim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.18)',
  },
  corner: {position: 'absolute', borderColor: palette.scanFrame},
  laser: {
    position: 'absolute',
    left: '10%',
    right: '10%',
    height: 3,
    backgroundColor: palette.accent,
    shadowColor: palette.accent,
    shadowOpacity: 0.9,
    shadowRadius: 14,
    shadowOffset: {width: 0, height: 0},
  },
  scanningText: {
    fontFamily: fontFamily.mono,
    fontWeight: '800',
    letterSpacing: 1,
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 3,
  },
  idle: {alignItems: 'center', paddingHorizontal: 16},
  idleText: {
    marginTop: 6,
    textAlign: 'center',
    textShadowColor: 'rgba(0,0,0,0.55)',
    textShadowOffset: {width: 0, height: 1},
    textShadowRadius: 3,
  },
});
