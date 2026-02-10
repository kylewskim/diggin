import AppKit
import ApplicationServices
import Foundation
import Combine
import CryptoKit

class PasteboardService: ObservableObject {
    @Published var captureEnabled = false
    @Published var lastCapturedType: ItemType?
    
    private let pasteboard = NSPasteboard.general
    private var lastChangeCount: Int = 0
    private var timer: Timer?
    private var cancellables = Set<AnyCancellable>()
    private var capturedHashes = Set<String>()
    
    private let firestoreService: FirestoreService
    private var currentGoalId: String?
    private var currentUserId: String?
    
    init(firestoreService: FirestoreService) {
        self.firestoreService = firestoreService
        self.lastChangeCount = pasteboard.changeCount
    }
    
    func startCapturing(goalId: String, userId: String) {
        guard !captureEnabled else { return }
        
        self.currentGoalId = goalId
        self.currentUserId = userId
        self.captureEnabled = true
        self.lastChangeCount = pasteboard.changeCount
        self.capturedHashes.removeAll()
        
        // Start polling pasteboard every 500ms
        print("📋 Pasteboard capture STARTED for goalId=\(goalId), userId=\(userId)")
        timer = Timer(timeInterval: 0.5, repeats: true) { [weak self] _ in
            self?.checkPasteboard()
        }
        if let timer = timer {
            RunLoop.main.add(timer, forMode: .common)
        }
    }
    
    func stopCapturing() {
        captureEnabled = false
        timer?.invalidate()
        timer = nil
        currentGoalId = nil
        currentUserId = nil
        capturedHashes.removeAll()
        print("🛑 Pasteboard capture STOPPED")
    }
    
    private func checkPasteboard() {
        let currentChangeCount = pasteboard.changeCount
        
        guard currentChangeCount != lastChangeCount else { return }
        lastChangeCount = currentChangeCount
        print("🔎 Pasteboard change detected. changeCount=\(currentChangeCount)")
        
        // Get source app and URL
        let sourceApp = getFrontmostAppName()
        let sourceURL = getBrowserURL(sourceApp: sourceApp)
        if let sourceApp = sourceApp {
            print("🪟 Frontmost app: \(sourceApp) | URL: \(sourceURL ?? "-")")
        }
        
        // Try to capture content
        Task {
            await captureContent(sourceApp: sourceApp, sourceURL: sourceURL)
        }
    }
    
    private func captureContent(sourceApp: String?, sourceURL: String?) async {
        guard let goalId = currentGoalId, let userId = currentUserId else { return }
        
        // Get app icon path if sourceApp is available
        var sourceAppIcon: String?
        if let appName = sourceApp {
            sourceAppIcon = await getAppIconPath(appName: appName)
        }
        
        // Try text first
        if let text = pasteboard.string(forType: .string), !text.isEmpty {
            let hash = hashContent(text)
            guard !capturedHashes.contains(hash) else { return }
            
            capturedHashes.insert(hash)
            
            do {
                print("✍️ Captured TEXT (len=\(text.count)). Saving...")
                _ = try await firestoreService.createTextItem(
                    goalId: goalId,
                    text: text,
                    userId: userId,
                    sourceApp: sourceApp,
                    sourceURL: sourceURL,
                    sourceAppIcon: sourceAppIcon
                )
                print("✅ Saved TEXT item to Firestore")
                
                await MainActor.run {
                    self.lastCapturedType = .text
                }
            } catch {
                print("❌ Error saving TEXT: \(error)")
            }
        }
        // Try image
        else if let image = pasteboard.readObjects(forClasses: [NSImage.self])?.first as? NSImage,
                let imageData = image.tiffRepresentation,
                let bitmapImage = NSBitmapImageRep(data: imageData),
                let pngData = bitmapImage.representation(using: .png, properties: [:]) {
            
            let hash = hashData(pngData)
            guard !capturedHashes.contains(hash) else { return }
            
            capturedHashes.insert(hash)
            
            do {
                print("🖼️ Captured IMAGE (\(pngData.count) bytes). Uploading...")
                _ = try await firestoreService.createImageItem(
                    goalId: goalId,
                    imageData: pngData,
                    userId: userId,
                    sourceApp: sourceApp,
                    sourceURL: sourceURL,
                    sourceAppIcon: sourceAppIcon
                )
                print("✅ Saved IMAGE item to Firestore/Storage")
                
                await MainActor.run {
                    self.lastCapturedType = .image
                }
            } catch {
                print("❌ Error saving IMAGE: \(error)")
            }
        } else {
            // No text or image data found
            if let types = pasteboard.types {
                print("ℹ️ Pasteboard types present: \(types.map{ $0.rawValue }.joined(separator: ", "))")
            }
        }
    }
    
    private func getAppIconPath(appName: String) async -> String? {
        // Try to get app icon from NSWorkspace
        guard let app = NSWorkspace.shared.runningApplications.first(where: { $0.localizedName == appName }),
              let bundleURL = app.bundleURL else {
            print("⚠️ Could not find bundle for app: \(appName)")
            return nil
        }
        
        // Get app icon
        let icon = NSWorkspace.shared.icon(forFile: bundleURL.path)
        
        // Resize icon to 32x32 for efficiency
        let targetSize = NSSize(width: 32, height: 32)
        let smallIcon = NSImage(size: targetSize)
        smallIcon.lockFocus()
        icon.draw(in: NSRect(origin: .zero, size: targetSize),
                  from: NSRect(origin: .zero, size: icon.size),
                  operation: .copy,
                  fraction: 1.0)
        smallIcon.unlockFocus()
        
        // Convert to PNG data
        guard let tiffData = smallIcon.tiffRepresentation,
              let bitmapImage = NSBitmapImageRep(data: tiffData),
              let pngData = bitmapImage.representation(using: .png, properties: [:]) else {
            print("⚠️ Could not convert icon to PNG for app: \(appName)")
            return nil
        }
        
        // Upload icon to storage
        do {
            let iconPath = try await firestoreService.uploadAppIcon(appName: appName, iconData: pngData)
            print("📱 Uploaded app icon for \(appName): \(iconPath)")
            return iconPath
        } catch {
            print("❌ Error uploading app icon for \(appName): \(error)")
            return nil
        }
    }
    
    private func getFrontmostAppName() -> String? {
        return NSWorkspace.shared.frontmostApplication?.localizedName
    }
    
    private func getBrowserURL(sourceApp: String?) -> String? {
        guard let sourceApp = sourceApp else { return nil }

        // 1) Primary: AppleScript for well-known browsers
        let scriptURL: String? = {
            let appleScriptSupported = [
                "Safari",
                "Safari Technology Preview",
                "Google Chrome", "Chrome", "Chromium",
                "Microsoft Edge",
                "Brave Browser",
                "Arc",
                "Vivaldi",
                "Opera",
                "Orion"
            ]
            guard appleScriptSupported.contains(sourceApp) else { return nil }

            let script: String
            switch sourceApp {
            case "Safari", "Safari Technology Preview":
                script = """
                tell application "\(sourceApp)"
                    if (count of windows) > 0 then
                        return URL of current tab of front window
                    end if
                end tell
                """
            default:
                // Chromium-family, Arc, Brave, Vivaldi, Opera, Edge
                script = """
                tell application "\(sourceApp)"
                    if (count of windows) > 0 then
                        return URL of active tab of front window
                    end if
                end tell
                """
            }

            var error: NSDictionary?
            if let scriptObject = NSAppleScript(source: script) {
                let output = scriptObject.executeAndReturnError(&error)
                if error == nil {
                    return output.stringValue
                } else {
                    if let err = error { print("⚠️ AppleScript failed for \(sourceApp): \(err)") }
                }
            }
            return nil
        }()

        if let url = scriptURL, !url.isEmpty { return url }

        // 2) Fallback: Accessibility API (AXURL / AXDocument)
        if let url = getURLViaAccessibility() { return url }

        // 3) Fallback: Extract from window title with regex
        if let url = getURLFromWindowTitle() { return url }

        return nil
    }

    // MARK: - Accessibility fallbacks
    private func getURLViaAccessibility() -> String? {
        // Check trust
        if !AXIsProcessTrusted() {
            print("⚠️ Accessibility permission not granted. Enable in System Settings → Privacy & Security → Accessibility.")
        }

        guard let frontApp = NSWorkspace.shared.frontmostApplication else { return nil }
        let appRef = AXUIElementCreateApplication(frontApp.processIdentifier)

        var focusedWindow: CFTypeRef?
        let result = AXUIElementCopyAttributeValue(appRef, kAXFocusedWindowAttribute as CFString, &focusedWindow)
        guard result == .success, let fw = focusedWindow else { return nil }
        let windowRef = fw as! AXUIElement

        // Try AXURL
        if let urlString: String = axString(windowRef, kAXURLAttribute as CFString) { return urlString }
        // Try AXDocument
        if let docString: String = axString(windowRef, kAXDocumentAttribute as CFString) { return docString }

        return nil
    }

    private func getURLFromWindowTitle() -> String? {
        guard let frontApp = NSWorkspace.shared.frontmostApplication else { return nil }
        let appRef = AXUIElementCreateApplication(frontApp.processIdentifier)

        var focusedWindow: CFTypeRef?
        let result = AXUIElementCopyAttributeValue(appRef, kAXFocusedWindowAttribute as CFString, &focusedWindow)
        guard result == .success, let fw = focusedWindow else { return nil }
        let windowRef = fw as! AXUIElement

        if let title: String = axString(windowRef, kAXTitleAttribute as CFString) {
            if let detector = try? NSDataDetector(types: NSTextCheckingResult.CheckingType.link.rawValue) {
                let range = NSRange(location: 0, length: (title as NSString).length)
                if let match = detector.firstMatch(in: title, options: [], range: range),
                   let r = Range(match.range, in: title) {
                    return String(title[r])
                }
            }
        }
        return nil
    }

    private func axString(_ element: AXUIElement, _ attr: CFString) -> String? {
        var value: CFTypeRef?
        let res = AXUIElementCopyAttributeValue(element, attr, &value)
        if res == .success, let v = value {
            if CFGetTypeID(v) == CFStringGetTypeID() {
                return (v as! CFString) as String
            } else if let str = v as? String {
                return str
            }
        }
        return nil
    }
    
    private func hashContent(_ content: String) -> String {
        let data = Data(content.utf8)
        let hash = SHA256.hash(data: data)
        return hash.compactMap { String(format: "%02x", $0) }.joined()
    }
    
    private func hashData(_ data: Data) -> String {
        let hash = SHA256.hash(data: data)
        return hash.compactMap { String(format: "%02x", $0) }.joined()
    }
}

