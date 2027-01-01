import { useEffect, useRef, useState } from 'react';
import { useWindowDimensions } from 'react-native';
import {
  KeyboardController,
  KeyboardEvents,
  useReanimatedKeyboardAnimation,
} from 'react-native-keyboard-controller';
import {
  Easing,
  useAnimatedStyle,
  useDerivedValue,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';

/** About how long the iPhone keyboard takes. */
const SLIDE = { duration: 250, easing: Easing.bezier(0.23, 1, 0.32, 1) };

/** How tall the keyboard was last time, so the panel can match it. */
let lastKeyboard = 0;

/**
 * A panel that takes the keyboard's place under a chat, like the GIF panel in
 * WhatsApp. Swapping one for the other moves nothing above them.
 *
 * The text box sits on `lift`: the keyboard or the panel, whichever is higher.
 * The message list gets the same room through KeyboardChatScrollView:
 * - `floor` (its blankSpace) holds the room while the panel is open. It is a
 *   minimum, so the keyboard can come and go behind it without a jump.
 * - `extra` (its extraContentPadding) scrolls the messages along as it changes.
 *   Changing it while `floor` covers the difference moves nothing.
 * - `frozen` keeps the list still while the keyboard leaves from behind the panel.
 *
 * @param offset What the keyboard covers below the chat (the tab bar).
 */
export function useKeyboardPanel(offset: number) {
  const window = useWindowDimensions();
  const { height: keyboard, progress } = useReanimatedKeyboardAnimation();
  const [open, setOpen] = useState(false);
  // Stays true while the panel slides away.
  const [mounted, setMounted] = useState(false);
  const [searching, setSearching] = useState(false);
  const [height, setHeight] = useState(0);
  const state = useRef({ open: false, searching: false });

  const panel = useSharedValue(0);
  const search = useSharedValue(0);
  const floor = useSharedValue(0);
  const extra = useSharedValue(0);
  const frozen = useSharedValue(false);

  // While searching, this much of the panel shows above the keyboard.
  const searchHeight = Math.min(height, Math.max(170, Math.min(240, window.height * 0.27)));

  const lift = useDerivedValue(() => {
    const keys = Math.max(0, -keyboard.get() - progress.get() * offset);
    return Math.max(keys + search.get(), panel.get());
  });
  const liftStyle = useAnimatedStyle(() => ({ transform: [{ translateY: -lift.get() }] }));
  const panelStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: height - lift.get() }],
  }));

  const mark = (isOpen: boolean, isSearching: boolean) => {
    state.current = { open: isOpen, searching: isSearching };
    setOpen(isOpen);
    setSearching(isSearching);
  };

  /** The keyboard is up in the panel's place: drop the panel behind it. */
  const handOver = () => {
    mark(false, false);
    setMounted(false);
    scheduleOnUI(() => {
      'worklet';
      panel.set(0);
      floor.set(0);
      search.set(withTiming(0, SLIDE));
      extra.set(withTiming(0, SLIDE));
    });
  };

  const show = () => {
    const keyboardIsUp = KeyboardController.isVisible();
    const fallback = Math.max(240, Math.min(336, window.height * 0.38));
    const to = Math.round((lastKeyboard || fallback) - offset);
    setHeight(to);
    setMounted(true);
    mark(true, false);
    if (keyboardIsUp) {
      scheduleOnUI(() => {
        'worklet';
        frozen.set(true);
        floor.set(to);
        panel.set(to);
      });
      void KeyboardController.dismiss().then(() => frozen.set(false));
      return;
    }
    scheduleOnUI(() => {
      'worklet';
      extra.set(withTiming(to, SLIDE));
      panel.set(
        withTiming(to, SLIDE, (finished) => {
          'worklet';
          if (!finished) return;
          floor.set(to);
          extra.set(0);
        }),
      );
    });
  };

  const hide = () => {
    if (!state.current.open) return;
    const wasSearching = state.current.searching;
    mark(false, false);
    if (wasSearching) void KeyboardController.dismiss();
    scheduleOnUI(() => {
      'worklet';
      const slideAway = () => {
        'worklet';
        floor.set(0);
        search.set(withTiming(0, SLIDE));
        extra.set(withTiming(0, SLIDE));
        panel.set(
          withTiming(0, SLIDE, (finished) => {
            'worklet';
            if (finished) scheduleOnRN(setMounted, false);
          }),
        );
      };
      if (wasSearching || floor.get() === 0) {
        slideAway();
        return;
      }
      // Hand the room from `floor` to `extra` first, so the list follows it down.
      extra.set(floor.get());
      requestAnimationFrame(slideAway);
    });
  };

  const setSearchRoom = (to: number) => {
    scheduleOnUI(() => {
      'worklet';
      search.set(withTiming(to, SLIDE));
      extra.set(withTiming(to, SLIDE));
    });
  };

  const onSearchFocus = () => {
    if (!state.current.open) return;
    mark(true, true);
    setSearchRoom(searchHeight);
  };
  const onSearchBlur = () => {
    if (!state.current.searching) return;
    mark(true, false);
    setSearchRoom(0);
  };

  /** The chat's own text box was tapped. */
  const onInputFocus = () => {
    if (!state.current.open) return;
    state.current.searching = false;
    // Coming from the search box the keyboard is already up; else wait for it.
    if (KeyboardController.isVisible()) handOver();
  };

  const onKeyboardShown = (e: { height: number }) => {
    lastKeyboard = e.height;
    frozen.set(false);
    if (state.current.open && !state.current.searching) handOver();
  };
  const shown = useRef(onKeyboardShown);
  useEffect(() => {
    shown.current = onKeyboardShown;
  });
  useEffect(() => {
    const sub = KeyboardEvents.addListener('keyboardDidShow', (e) => shown.current(e));
    return () => sub.remove();
  }, []);

  return {
    open,
    mounted,
    height,
    /** How much of the panel the keyboard hides while searching. */
    hidden: searching ? height - searchHeight : 0,
    liftStyle,
    panelStyle,
    /** For KeyboardChatScrollView. */
    list: { blankSpace: floor, extraContentPadding: extra, freeze: frozen },
    show,
    hide,
    onSearchFocus,
    onSearchBlur,
    onInputFocus,
  };
}
