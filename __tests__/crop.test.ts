import { centerCrop, coverSize, visibleCrop } from '../src/utils/crop';

const frame = { width: 360, height: 202.5 }; // 16:9

it('covers the frame, whichever way the photo is turned', () => {
  expect(coverSize({ width: 3000, height: 4000 }, frame)).toEqual({ width: 360, height: 480 });
  expect(coverSize({ width: 4000, height: 1000 }, frame)).toEqual({ width: 810, height: 202.5 });
});

describe('visibleCrop', () => {
  const photo = { width: 3600, height: 4800 };

  it('takes what shows in the frame', () => {
    expect(visibleCrop(photo, frame, { x: 0, y: 100, zoom: 1 })).toEqual({
      originX: 0,
      originY: 1000,
      width: 3600,
      height: 2025,
    });
  });

  it('takes less of the photo when zoomed in', () => {
    expect(visibleCrop(photo, frame, { x: 180, y: 0, zoom: 2 })).toEqual({
      originX: 900,
      originY: 0,
      width: 1800,
      height: 1012,
    });
  });

  it('never leaves the photo, even while the scroll view bounces', () => {
    for (const view of [
      { x: -50, y: -80, zoom: 1 },
      { x: 9999, y: 9999, zoom: 3 },
      { x: 0, y: 0, zoom: 0.6 },
    ]) {
      const c = visibleCrop(photo, frame, view);
      expect(c.originX).toBeGreaterThanOrEqual(0);
      expect(c.originY).toBeGreaterThanOrEqual(0);
      expect(c.originX + c.width).toBeLessThanOrEqual(photo.width);
      expect(c.originY + c.height).toBeLessThanOrEqual(photo.height);
    }
  });
});

it('centers a square', () => {
  expect(centerCrop({ width: 1000, height: 600 }, 1)).toEqual({
    originX: 200,
    originY: 0,
    width: 600,
    height: 600,
  });
});
