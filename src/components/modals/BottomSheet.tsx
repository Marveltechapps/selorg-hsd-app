import React from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useResponsiveLayout} from '../../hooks/useResponsiveLayout';
import {palette, radius} from '../../theme';

interface BottomSheetProps {
  visible: boolean;
  onDismiss: () => void;
  /** Fires once the sheet's window is on screen and can take input focus. */
  onShow?: () => void;
  children: React.ReactNode;
}

export const BottomSheet: React.FC<BottomSheetProps> = ({visible, onDismiss, onShow, children}) => {
  const insets = useSafeAreaInsets();
  const {contentMaxWidth, isTablet} = useResponsiveLayout();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onDismiss}
      onShow={onShow}>
      {/* Android Modal windows already use SOFT_INPUT_ADJUST_RESIZE; a second resize here
          collapses the sheet under the keyboard. */}
      <KeyboardAvoidingView
        style={styles.fill}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Pressable style={styles.scrim} onPress={onDismiss} />
        <View
          style={[
            styles.sheet,
            {paddingBottom: 28 + insets.bottom},
            isTablet && contentMaxWidth
              ? {maxWidth: contentMaxWidth, alignSelf: 'center', width: '100%'}
              : null,
          ]}>
          <View style={styles.handle} />
          {children}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  fill: {flex: 1, justifyContent: 'flex-end'},
  scrim: {...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,15,25,0.6)'},
  sheet: {
    backgroundColor: palette.card,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    paddingHorizontal: 24,
    paddingTop: 12,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: palette.border,
    alignSelf: 'center',
    marginBottom: 18,
  },
});
