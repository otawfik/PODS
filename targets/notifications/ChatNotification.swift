import Foundation
import Intents
import UserNotifications

/// A chat push, read from what the server sent.
struct ChatNotification {
  let original: UNNotificationContent
  let senderId: String
  let photo: URL?
  let color: String?
  let conversation: String

  /// Nil for every other kind of push, which is shown as it came.
  init?(_ content: UNNotificationContent) {
    // Expo puts a push's `data` under "body".
    guard
      let data = content.userInfo["body"] as? [String: Any],
      data["type"] as? String == "chat_message",
      let sender = data["sender"] as? [String: Any],
      let id = sender["id"] as? String,
      let conversation = (data["activityId"] ?? data["podId"]) as? String
    else { return nil }
    original = content
    senderId = id
    photo = (sender["photo"] as? String).flatMap(URL.init(string:)).flatMap(Self.trusted)
    color = sender["color"] as? String
    self.conversation = conversation
  }

  /// The same notification, shown as a message from its sender.
  func content() async -> UNNotificationContent? {
    var picture = await downloadPhoto()
    if picture == nil { picture = InitialsAvatar.png(name: original.title, color: color) }
    let image = picture.map { INImage(imageData: $0) }

    let sender = person(id: senderId, name: original.title, image: image, isMe: false)
    let me = person(id: "me", name: nil, image: nil, isMe: true)
    let intent = INSendMessageIntent(
      // iOS shows the group's name only with a second person listed.
      recipients: [sender, me],
      outgoingMessageType: .outgoingMessageText,
      // Left out so message text isn't kept in Siri's history.
      content: nil,
      speakableGroupName: INSpeakableString(spokenPhrase: original.subtitle),
      conversationIdentifier: conversation,
      serviceName: nil,
      sender: sender,
      attachments: nil)
    // For a group, iOS shows this picture and not the sender's own.
    if let image { intent.setImage(image, forParameterNamed: \.speakableGroupName) }

    let interaction = INInteraction(intent: intent, response: nil)
    interaction.direction = .incoming
    try? await interaction.donate()
    return try? original.updating(from: intent)
  }

  private func person(id: String, name: String?, image: INImage?, isMe: Bool) -> INPerson {
    INPerson(
      personHandle: INPersonHandle(value: id, type: .unknown),
      nameComponents: nil, displayName: name, image: image,
      contactIdentifier: nil, customIdentifier: id, isMe: isMe)
  }

  /// Photos only ever come from our own storage.
  private static func trusted(_ url: URL) -> URL? {
    url.scheme == "https" && url.host?.hasSuffix(".supabase.co") == true ? url : nil
  }

  private func downloadPhoto() async -> Data? {
    guard let photo else { return nil }
    let request = URLRequest(url: photo, timeoutInterval: 10)
    guard
      let (data, response) = try? await URLSession.shared.data(for: request),
      (response as? HTTPURLResponse)?.statusCode == 200,
      // Storage allows 1 MB; anything bigger isn't one of ours.
      data.count <= 1_048_576
    else { return nil }
    return data
  }
}
