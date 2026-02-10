import SwiftUI
import AppKit
import Combine

class FloatingHUDController {
    static let shared = FloatingHUDController()
    
    private var window: NSWindow?
    private var hostingView: NSHostingView<FloatingHUDView>?
    
    private init() {}
    
    func show(goal: Goal, goalViewModel: GoalViewModel) {
        hide() // Hide existing window first
        
        let hudView = FloatingHUDView(goal: goal, goalViewModel: goalViewModel)
        let hosting = NSHostingView(rootView: hudView)
        
        // Use NSPanel instead of NSWindow for nonactivating behavior
        let panel = NSPanel(
            contentRect: NSRect(x: 0, y: 0, width: 300, height: 80),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        
        panel.contentView = hosting
        panel.backgroundColor = .clear
        panel.isOpaque = false
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        panel.hasShadow = true
        panel.isMovableByWindowBackground = true
        
        // Position in top-right corner
        if let screen = NSScreen.main {
            let screenFrame = screen.visibleFrame
            let panelFrame = panel.frame
            let x = screenFrame.maxX - panelFrame.width - 20
            let y = screenFrame.maxY - panelFrame.height - 20
            panel.setFrameOrigin(NSPoint(x: x, y: y))
        }
        
        panel.orderFrontRegardless()
        
        // Store as NSWindow (NSPanel is a subclass of NSWindow)
        self.window = panel
        self.hostingView = hosting
    }
    
    @MainActor
    func hide() {
        guard let win = window else { return }
        
        print("🪟 Hiding Floating HUD window...")
        
        // Remove content view first to break retain cycles
        // This will trigger onDisappear in FloatingHUDView
        win.contentView = nil
        
        // Clear hosting view reference
        hostingView = nil
        
        // Close window
        win.close()
        
        // Clear window reference
        window = nil
        
        print("🪟 Floating HUD window closed and cleaned up")
    }
}

struct FloatingHUDView: View {
    let goal: Goal
    @ObservedObject var goalViewModel: GoalViewModel
    
    @State private var showCheckmark = false
    @State private var flashBackground = false
    @State private var timerCancellable: AnyCancellable?
    
    var body: some View {
        HStack(spacing: 16) {
            // Timer
            VStack(alignment: .leading, spacing: 4) {
                Text(goal.title)
                    .font(.caption)
                    .foregroundColor(.secondary)
                    .lineLimit(1)
                
                // Use goal.timeRemaining directly which updates based on current time
                // Timer will trigger view refresh via timeUpdateCounter
                let displayTime = goalViewModel.goals.first(where: { $0.id == goal.id })?.timeRemaining ?? goal.timeRemaining ?? 0
                Text(formatTime(displayTime))
                    .font(.system(size: 24, weight: .semibold, design: .monospaced))
                    .id(goalViewModel.timeUpdateCounter) // Force view refresh when counter changes
            }
            
            Spacer()
            
            // Capture feedback
            if showCheckmark {
                VStack {
                    Image(systemName: "checkmark.circle.fill")
                        .font(.system(size: 20))
                        .foregroundColor(.green)
                    
                    if let captureType = goalViewModel.lastCapturedType {
                        Text(captureType == .text ? "Text" : "Image")
                            .font(.caption2)
                            .foregroundColor(.secondary)
                    }
                }
                .transition(.scale.combined(with: .opacity))
            }
            
            // Controls
            VStack(spacing: 8) {
                Button(action: {
                    // Pause functionality
                }) {
                    Image(systemName: "pause.fill")
                        .font(.caption)
                }
                .buttonStyle(.plain)
                
                Button(action: {
                    stopGoal()
                }) {
                    Image(systemName: "stop.fill")
                        .font(.caption)
                        .foregroundColor(.red)
                }
                .buttonStyle(.plain)
            }
        }
        .padding()
        .background(
            RoundedRectangle(cornerRadius: 12)
                .fill(flashBackground ? Color.green.opacity(0.15) : Color(NSColor.windowBackgroundColor))
                .animation(.easeOut(duration: 0.25), value: flashBackground)
                .shadow(color: .black.opacity(0.2), radius: 10, x: 0, y: 5)
        )
        .frame(width: 300, height: 80)
        .onAppear {
            // Only start timer if goal is active
            guard goal.status == .active else {
                print("⏸️ Goal is not active, skipping timer")
                return
            }
            
            startTimer()
        }
        .onDisappear {
            // Clean up timer immediately
            stopTimer()
        }
        .onChange(of: goalViewModel.activeGoal) { _, newValue in
            // If activeGoal becomes nil or different goal, stop timer
            if newValue == nil || newValue?.id != goal.id {
                stopTimer()
            }
        }
        .onChange(of: goalViewModel.lastCapturedType) { _, newValue in
            if newValue != nil {
                withAnimation {
                    showCheckmark = true
                    flashBackground = true
                }
                
                // Hide after 2 seconds
                DispatchQueue.main.asyncAfter(deadline: .now() + 2) {
                    withAnimation {
                        showCheckmark = false
                        flashBackground = false
                    }
                }
            }
        }
    }
    
    private func formatTime(_ seconds: TimeInterval) -> String {
        let minutes = Int(seconds) / 60
        let secs = Int(seconds) % 60
        return String(format: "%02d:%02d", minutes, secs)
    }
    
    private func startTimer() {
        // Clean up any existing timer first
        stopTimer()
        
        let goalId = goal.id!
        let goalViewModelRef = goalViewModel
        
        // Create timer publisher
        let timerPublisher = Timer.publish(every: 1, on: .main, in: .common)
            .autoconnect()
        
        // Store cancellable without self-reference in closure
        timerCancellable = timerPublisher
            .sink { [weak goalViewModelRef] _ in
                guard let goalViewModel = goalViewModelRef else {
                    return
                }
                
                // Check if goal is still active via view model
                guard let activeGoal = goalViewModel.activeGoal,
                      activeGoal.id == goalId,
                      activeGoal.status == .active else {
                    // Goal is no longer active, timer will be stopped by onChange
                    return
                }
                
                // Trigger view update by incrementing counter
                goalViewModel.timeUpdateCounter += 1
                
                // Check if time expired
                let remaining = activeGoal.timeRemaining ?? 0
                if remaining <= 0 {
                    Task { @MainActor in
                        await goalViewModel.stopGoal(goalId: goalId)
                    }
                }
            }
    }
    
    private func stopTimer() {
        // Cancel timer immediately (we're already on main thread from SwiftUI)
        timerCancellable?.cancel()
        timerCancellable = nil
    }
    
    private func stopGoal() {
        // Stop timer immediately
        stopTimer()
        
        print("🛑 Stop button pressed, canceling timer and stopping goal")
        
        Task { @MainActor in
            await goalViewModel.stopGoal(goalId: goal.id!)
            // HUD will be hidden by HomeView's onChange handler
            // But we can also hide it here for safety
            FloatingHUDController.shared.hide()
        }
    }
}

