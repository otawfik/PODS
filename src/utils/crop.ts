export interface Size {
  width: number;
  height: number;
}

export interface Crop extends Size {
  originX: number;
  originY: number;
}

/** How big a photo must be drawn to just cover a frame. */
export function coverSize(photo: Size, frame: Size): Size {
  const scale = Math.max(frame.width / photo.width, frame.height / photo.height);
  return { width: photo.width * scale, height: photo.height * scale };
}

/**
 * The part of the photo showing in the frame, in photo pixels. `view` is
 * where a scroll view holding the photo at coverSize() has been moved to.
 * Always inside the photo, even mid-bounce.
 */
export function visibleCrop(
  photo: Size,
  frame: Size,
  view: { x: number; y: number; zoom: number },
): Crop {
  const drawn = coverSize(photo, frame);
  const perPoint = photo.width / (drawn.width * Math.max(view.zoom, 1));
  const width = Math.min(Math.floor(frame.width * perPoint), photo.width);
  const height = Math.min(Math.floor(frame.height * perPoint), photo.height);
  const inside = (at: number, size: number, max: number) =>
    Math.round(Math.min(Math.max(at * perPoint, 0), max - size));
  return {
    originX: inside(view.x, width, photo.width),
    originY: inside(view.y, height, photo.height),
    width,
    height,
  };
}

/** The largest centered crop with this shape. */
export function centerCrop(photo: Size, ratio: number): Crop {
  const width = Math.min(photo.width, Math.floor(photo.height * ratio));
  const height = Math.min(photo.height, Math.floor(photo.width / ratio));
  return {
    originX: Math.floor((photo.width - width) / 2),
    originY: Math.floor((photo.height - height) / 2),
    width,
    height,
  };
}
