import React, { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Animated, { cubicBezier, type CSSStyle } from 'react-native-reanimated';
import { SheetScrim } from '../constants/colors';
import { useTheme } from '../context/ThemeContext';
import { useReduceMotion } from '../hooks/useReduceMotion';

interface Props {
  visible: boolean;
  onClose: () => void;
  /** Once it's fully gone (iOS). */
  onDismiss?: () => void;
  testID?: string;
  children: ReactNode;
}

/** A small card at the bottom over a dimmed screen. Tap outside to close. */
export default function BottomSheet({ visible, onClose, onDismiss, testID, children }: Props) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const reduceMotion = useReduceMotion();
  return (
    <Modal
      testID={testID}
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
      onDismiss={onDismiss}
    >
      <View style={styles.screen} accessibilityViewIsModal>
        <Pressable
          style={styles.outside}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel="Close"
        />
        <Animated.View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.card,
              borderColor: colors.border,
              paddingBottom: insets.bottom + 8,
            },
            reduceMotion ? null : rise,
          ]}
        >
          {children}
        </Animated.View>
      </View>
    </Modal>
  );
}

const rise: CSSStyle<ViewStyle> = {
  animationName: {
    from: { transform: [{ translateY: 80 }] },
    to: { transform: [{ translateY: 0 }] },
  },
  animationDuration: '240ms',
  animationTimingFunction: cubicBezier(0.32, 0.72, 0, 1),
};

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: SheetScrim },
  outside: { flex: 1 },
  sheet: {
    borderTopLeftRadius: 22,
    borderTopRightRadius: 22,
    borderWidth: 1,
    borderBottomWidth: 0,
    paddingHorizontal: 16,
    paddingTop: 16,
  },
});
