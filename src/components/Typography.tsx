import React from 'react';
import {
  Text as RNText,
  TextInput as RNTextInput,
  StyleSheet,
  type TextInputInstance,
  type TextInputProps,
  type TextProps,
  type TextStyle,
} from 'react-native';
import { resolveFont } from '../constants/typography';

// Drop-in replacements for React Native's Text and TextInput that apply the
// Campus Paper fonts. React Native has no global font setting, and custom
// fonts need one file per weight, so these read `fontFamily`/`fontWeight`
// from the style and swap in the matching loaded font.

function withFont(style: TextProps['style']) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  const fontFamily = resolveFont(flat.fontFamily, flat.fontWeight);
  // The weight now lives in the font file; leaving fontWeight set makes iOS
  // try to synthesize a bolder face.
  return [style, { fontFamily, fontWeight: 'normal' as const }];
}

export function Text({ style, ...rest }: TextProps) {
  return <RNText {...rest} style={withFont(style)} />;
}

export function TextInput({
  style,
  ref,
  ...rest
}: TextInputProps & { ref?: React.Ref<TextInputInstance> }) {
  return <RNTextInput {...rest} ref={ref} style={withFont(style)} />;
}
