/**
 * Runs for a moment when a chat message arrives and adds the sender's photo.
 * Set up by @bacons/apple-targets during prebuild.
 *
 * @type {import('@bacons/apple-targets/app.plugin').Config}
 */
module.exports = {
  type: "notification-service",
  name: "PodsNotifications",
  bundleIdentifier: ".notifications",
  // Same as the app, so it runs on every iPhone the app does.
  deploymentTarget: "16.4",
  frameworks: ["UserNotifications", "Intents"],
};
