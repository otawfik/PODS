import { ActionSheetIOS, Alert, Platform } from 'react-native';

export interface Action {
  label: string;
  onPress: () => void;
  destructive?: boolean;
}

/** The phone's own "pick one" menu, with Cancel added at the end. */
export function chooseAction(actions: Action[], title?: string): void {
  if (Platform.OS === 'ios') {
    const destructive = actions.findIndex((a) => a.destructive);
    ActionSheetIOS.showActionSheetWithOptions(
      {
        title,
        options: [...actions.map((a) => a.label), 'Cancel'],
        cancelButtonIndex: actions.length,
        destructiveButtonIndex: destructive >= 0 ? destructive : undefined,
      },
      (index) => actions[index]?.onPress(),
    );
    return;
  }
  Alert.alert(title ?? 'Message', undefined, [
    ...actions.map((a) => ({
      text: a.label,
      onPress: a.onPress,
      style: a.destructive ? ('destructive' as const) : ('default' as const),
    })),
  ], { cancelable: true });
}
