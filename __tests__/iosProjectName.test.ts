import { IOSConfig } from 'expo/config-plugins';

import appConfig from '../app.config';

const { expo } = appConfig;

// Expo names the generated Xcode project after `expo.name`. An app named
// "Pods" gets ios/Pods/, which is also CocoaPods' folder, and prebuild skips
// anything under Pods/ when it looks for AppDelegate.swift, so every iOS
// build failed with "Could not locate a valid AppDelegate".
describe('iOS native project name', () => {
  it('does not collide with the CocoaPods "Pods" folder', () => {
    expect(IOSConfig.XcodeUtils.sanitizedName(expo.name)).not.toBe('Pods');
  });

  it('still shows "Pods" under the icon on the home screen', () => {
    expect(expo.ios.infoPlist.CFBundleDisplayName).toBe('Pods');
  });
});
