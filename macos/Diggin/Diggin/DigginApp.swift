import SwiftUI
import FirebaseCore

// Global variable to ensure Firebase is configured before anything else
// This runs when the module is loaded, before any @StateObject initialization
private let _firebaseInitialized: Bool = {
    guard FirebaseApp.app() == nil else {
        return true
    }
    
    // Find the plist file
    var plistPath: String?
    
    // Try Bundle.main first (standard app bundle)
    if let mainPath = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") {
        plistPath = mainPath
    }
    // Try manual path construction from Resources
    else {
        let resourcePath = Bundle.main.resourcePath ?? ""
        let manualPath = (resourcePath as NSString).appendingPathComponent("GoogleService-Info.plist")
        if FileManager.default.fileExists(atPath: manualPath) {
            plistPath = manualPath
        }
    }
    
    guard let path = plistPath,
          let options = FirebaseOptions(contentsOfFile: path) else {
        fatalError("""
            Could not find or load GoogleService-Info.plist.
            
            Make sure:
            1. The file exists at: Diggin/GoogleService-Info.plist
            2. The file is added to the Xcode project and included in the app bundle
            3. Clean build folder (Cmd+Shift+K) and rebuild
            """)
    }
    
    // Debug: Log Bundle ID to verify it matches
    let currentBundleID = Bundle.main.bundleIdentifier ?? "nil"
    print("🔍 Current Bundle ID: \(currentBundleID)")
    print("🔍 Firebase expects Bundle ID: \(options.bundleID ?? "nil")")
    
    // Ensure Bundle ID matches
    if currentBundleID != options.bundleID {
        print("⚠️ WARNING: Bundle ID mismatch!")
        print("   Current: \(currentBundleID)")
        print("   Expected: \(options.bundleID ?? "nil")")
    }
    
    // Configure Firebase
    FirebaseApp.configure(options: options)
    print("✅ Firebase configured successfully")
    return true
}()

// Global function to configure Firebase - called when module loads
private func configureFirebaseIfNeeded() {
    guard FirebaseApp.app() == nil else {
        return
    }
    
    // Find the plist file
    var plistPath: String?
    
    // Try Bundle.main first (standard app bundle)
    if let mainPath = Bundle.main.path(forResource: "GoogleService-Info", ofType: "plist") {
        plistPath = mainPath
    }
    // Try manual path construction from Resources
    else {
        let resourcePath = Bundle.main.resourcePath ?? ""
        let manualPath = (resourcePath as NSString).appendingPathComponent("GoogleService-Info.plist")
        if FileManager.default.fileExists(atPath: manualPath) {
            plistPath = manualPath
        }
    }
    
    guard let path = plistPath,
          let options = FirebaseOptions(contentsOfFile: path) else {
        fatalError("""
            Could not find or load GoogleService-Info.plist.
            
            Make sure:
            1. The file exists at: Diggin/GoogleService-Info.plist
            2. The file is added to the Xcode project and included in the app bundle
            3. Clean build folder (Cmd+Shift+K) and rebuild
            """)
    }
    
    // Debug: Log Bundle ID to verify it matches
    let currentBundleID = Bundle.main.bundleIdentifier ?? "nil"
    print("🔍 Current Bundle ID: \(currentBundleID)")
    print("🔍 Firebase expects Bundle ID: \(options.bundleID ?? "nil")")
    
    // Ensure Bundle ID matches
    if currentBundleID != options.bundleID {
        print("⚠️ WARNING: Bundle ID mismatch!")
        print("   Current: \(currentBundleID)")
        print("   Expected: \(options.bundleID ?? "nil")")
    }
    
    // Configure Firebase
    FirebaseApp.configure(options: options)
    print("✅ Firebase configured successfully")
}

@main
struct DigginApp: App {
    @NSApplicationDelegateAdaptor(AppDelegate.self) var appDelegate
    @StateObject private var authViewModel: AuthViewModel
    @StateObject private var goalViewModel: GoalViewModel
    
    init() {
        // Configure Firebase FIRST, before creating any ViewModels
        configureFirebaseIfNeeded()
        
        // Now it's safe to initialize ViewModels
        _authViewModel = StateObject(wrappedValue: AuthViewModel())
        _goalViewModel = StateObject(wrappedValue: GoalViewModel())
    }
    
    var body: some Scene {
        WindowGroup {
            if authViewModel.isAuthenticated {
                HomeView()
                    .environmentObject(authViewModel)
                    .environmentObject(goalViewModel)
            } else {
                SignInView()
                    .environmentObject(authViewModel)
            }
        }
        .windowStyle(.hiddenTitleBar)
        .windowResizability(.contentSize)
        .defaultSize(width: 1136, height: 700)
        .commands {
            CommandGroup(replacing: .newItem) {}
        }
    }
}

class AppDelegate: NSObject, NSApplicationDelegate {
    func applicationDidFinishLaunching(_ notification: Notification) {
        // Disable tab bar
        NSWindow.allowsAutomaticWindowTabbing = false
    }
    
    func applicationShouldTerminateAfterLastWindowClosed(_ sender: NSApplication) -> Bool {
        return false // Keep app running even if window closed
    }
}
