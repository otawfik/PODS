import CoreGraphics
import CoreText
import Foundation
import ImageIO

/// The app's fallback avatar: white initials on the person's color
/// (src/components/AvatarInitials.tsx). iOS crops it to a circle.
enum InitialsAvatar {
  /// Navy ink, for people who haven't picked a color.
  private static let ink = "#1F2A44"

  static func png(name: String, color: String?, side: Int = 192) -> Data? {
    guard
      let context = CGContext(
        data: nil, width: side, height: side, bitsPerComponent: 8, bytesPerRow: 0,
        space: CGColorSpaceCreateDeviceRGB(),
        bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue),
      let background = cgColor(color ?? ink) ?? cgColor(ink)
    else { return nil }

    context.setFillColor(background)
    context.fill(CGRect(x: 0, y: 0, width: side, height: side))

    let font = CTFontCreateUIFontForLanguage(.emphasizedSystem, CGFloat(side) * 0.38, nil)
    let white = CGColor(srgbRed: 1, green: 1, blue: 1, alpha: 1)
    let line = CTLineCreateWithAttributedString(
      NSAttributedString(
        string: initials(name),
        attributes: [
          NSAttributedString.Key(kCTFontAttributeName as String): font as Any,
          NSAttributedString.Key(kCTForegroundColorAttributeName as String): white,
        ]))
    let box = CTLineGetImageBounds(line, context)
    context.textPosition = CGPoint(
      x: (CGFloat(side) - box.width) / 2 - box.minX,
      y: (CGFloat(side) - box.height) / 2 - box.minY)
    CTLineDraw(line, context)

    guard let image = context.makeImage() else { return nil }
    let data = NSMutableData()
    guard
      let file = CGImageDestinationCreateWithData(data, "public.png" as CFString, 1, nil)
    else { return nil }
    CGImageDestinationAddImage(file, image, nil)
    return CGImageDestinationFinalize(file) ? data as Data : nil
  }

  static func initials(_ name: String) -> String {
    name.split(separator: " ").prefix(2).compactMap(\.first).map(String.init).joined().uppercased()
  }

  /// "#4F6B47" as a color.
  private static func cgColor(_ hex: String) -> CGColor? {
    guard hex.count == 7, hex.hasPrefix("#"), let value = UInt32(hex.dropFirst(), radix: 16)
    else { return nil }
    let part = { (shift: UInt32) in CGFloat((value >> shift) & 0xFF) / 255 }
    return CGColor(srgbRed: part(16), green: part(8), blue: part(0), alpha: 1)
  }
}
