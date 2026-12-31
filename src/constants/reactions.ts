/** Double-tapping a message sends this one. */
export const HEART = '❤️';

/** The first row when you hold a message. */
export const QUICK_REACTIONS = [HEART, '👍', '😂', '😮', '😢', '🔥'];

/**
 * Everything you can react with. The database only accepts these
 * (react_to_message), so a new one needs a migration too.
 */
export const REACTIONS = [
  ...QUICK_REACTIONS,
  ...['👎', '🙏', '👏', '🎉', '💯', '😍', '🥹', '😭', '🤣', '😊', '😎', '🤔'],
  ...['🙄', '😴', '😅', '😬', '🤯', '🥳', '😡', '💀', '👀', '🤝', '💪', '🙌'],
  ...['✅', '❌', '❓', '⭐', '☕', '🍕', '📚', '🏀', '⚽', '🎮', '🎵', '🚀'],
];
