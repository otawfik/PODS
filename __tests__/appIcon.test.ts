import fs from 'fs';
import path from 'path';

import appConfig from '../app.config';
import { darkTheme, lightTheme } from '../src/constants/colors';

const root = path.join(__dirname, '..');
const { expo } = appConfig;

// PNG header: width and height are big-endian at bytes 16 and 20; the colour
// type at byte 25 is 4 (grey + alpha) or 6 (RGBA) when the image has alpha.
function png(file: string) {
  const buf = fs.readFileSync(path.join(root, file));
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    hasAlpha: buf[25] === 4 || buf[25] === 6,
  };
}

type SplashOptions = {
  image: string;
  imageWidth: number;
  backgroundColor: string;
  dark: { image: string; backgroundColor: string };
};

function splashPlugin(): SplashOptions {
  const entry = expo.plugins.find(
    (p: unknown) => Array.isArray(p) && p[0] === 'expo-splash-screen'
  ) as [string, SplashOptions] | undefined;
  if (!entry) throw new Error('expo-splash-screen plugin is not configured');
  return entry[1];
}

describe('app icon', () => {
  it('uses a 1024 px square icon with no transparency, as the App Store requires', () => {
    expect(png(expo.ios.icon.light)).toEqual({ width: 1024, height: 1024, hasAlpha: false });
    expect(png(expo.icon)).toEqual({ width: 1024, height: 1024, hasAlpha: false });
  });

  it('ships 1024 px dark and tinted versions for iOS 18 home screens', () => {
    expect(png(expo.ios.icon.dark)).toMatchObject({ width: 1024, height: 1024 });
    expect(png(expo.ios.icon.tinted)).toMatchObject({ width: 1024, height: 1024 });
  });

  it('puts the Android icon on the app paper colour', () => {
    expect(expo.android.adaptiveIcon.backgroundColor).toBe(lightTheme.background);
    expect(png(expo.android.adaptiveIcon.foregroundImage)).toMatchObject({ hasAlpha: true });
  });
});

describe('splash screen', () => {
  it('uses the splash screen plugin instead of the legacy splash key', () => {
    expect(expo).not.toHaveProperty('splash');
    expect(splashPlugin().image).toBeTruthy();
  });

  it('matches the app background in light and dark mode', () => {
    const splash = splashPlugin();
    expect(splash.backgroundColor).toBe(lightTheme.background);
    expect(splash.dark.backgroundColor).toBe(darkTheme.background);
  });

  it('uses transparent 1024 px marks so the background colour shows through', () => {
    const splash = splashPlugin();
    expect(png(splash.image)).toEqual({ width: 1024, height: 1024, hasAlpha: true });
    expect(png(splash.dark.image)).toEqual({ width: 1024, height: 1024, hasAlpha: true });
  });
});
