import Intents
import UserNotifications

/// Turns a chat push into a message from a person: their name and photo, with
/// the Pods icon in the corner. iOS draws that itself once it knows the sender.
///
/// The server sends `sender` in the push's data (supabase/functions/_shared/push.ts).
/// Whatever goes wrong here, the plain notification is still shown.
final class NotificationService: UNNotificationServiceExtension {
  private var work: Task<Void, Never>?
  private var delivery: Delivery?

  override func didReceive(
    _ request: UNNotificationRequest,
    withContentHandler contentHandler: @escaping (UNNotificationContent) -> Void
  ) {
    let delivery = Delivery(plain: request.content, handler: contentHandler)
    self.delivery = delivery
    work = Task {
      let content = await ChatNotification(request.content)?.content()
      delivery.finish(content)
    }
  }

  /// iOS is about to give up on us.
  override func serviceExtensionTimeWillExpire() {
    work?.cancel()
    delivery?.finish(nil)
  }
}

/// Hands iOS the notification exactly once, whoever gets there first.
private final class Delivery: @unchecked Sendable {
  private let lock = NSLock()
  private let plain: UNNotificationContent
  private var handler: ((UNNotificationContent) -> Void)?

  init(plain: UNNotificationContent, handler: @escaping (UNNotificationContent) -> Void) {
    self.plain = plain
    self.handler = handler
  }

  func finish(_ content: UNNotificationContent?) {
    lock.lock()
    let handler = self.handler
    self.handler = nil
    lock.unlock()
    handler?(content ?? plain)
  }
}
