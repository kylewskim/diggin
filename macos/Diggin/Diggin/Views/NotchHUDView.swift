import SwiftUI
import AppKit
import Combine
import FirebaseCore

class NotchHUDController {
    static let shared = NotchHUDController()
    
    private var window: NSWindow?
    private var hostingView: NSHostingView<NotchHUDView>?
    
    private init() {}
    
    func show(goal: Goal, goalViewModel: GoalViewModel) {
        hide() // Hide existing window first
        
        let hudView = NotchHUDView(goal: goal, goalViewModel: goalViewModel)
        let hosting = NSHostingView(rootView: hudView)
        
        // Get screen dimensions
        guard let screen = NSScreen.main else { return }
        let screenFrame = screen.frame
        
        // MacBook notch approximate dimensions (width: ~200-220pt, adjust as needed)
        let notchWidth: CGFloat = 250
        let collapsedHeight: CGFloat = 40
        
        // Use NSPanel instead of NSWindow for nonactivating behavior
        let panel = NSPanel(
            contentRect: NSRect(x: 0, y: 0, width: notchWidth, height: collapsedHeight),
            styleMask: [.borderless, .nonactivatingPanel],
            backing: .buffered,
            defer: false
        )
        
        panel.contentView = hosting
        panel.backgroundColor = .clear
        panel.isOpaque = false
        panel.level = .floating
        panel.collectionBehavior = [.canJoinAllSpaces, .stationary, .ignoresCycle]
        panel.hasShadow = false
        panel.isMovableByWindowBackground = false
        
        // Position at top center (below notch area)
        let x = screenFrame.midX - (notchWidth / 2)
        let y = screenFrame.maxY - collapsedHeight
        panel.setFrameOrigin(NSPoint(x: x, y: y))
        
        panel.orderFrontRegardless()
        
        // Store as NSWindow (NSPanel is a subclass of NSWindow)
        self.window = panel
        self.hostingView = hosting
    }
    
    @MainActor
    func hide() {
        guard let win = window else { return }
        
        print("🪟 Hiding Notch HUD window...")
        
        // Remove content view first to break retain cycles
        win.contentView = nil
        
        // Clear hosting view reference
        hostingView = nil
        
        // Close window
        win.close()
        
        // Clear window reference
        window = nil
        
        print("🪟 Notch HUD window closed and cleaned up")
    }
    
    // Method to update window height when expanded/collapsed
    @MainActor
    func updateHeight(_ newHeight: CGFloat) {
        guard let win = window, let screen = NSScreen.main else { return }
        
        let screenFrame = screen.frame
        let currentFrame = win.frame
        let notchWidth = currentFrame.width
        
        // Position at top center
        let x = screenFrame.midX - (notchWidth / 2)
        let y = screenFrame.maxY - newHeight
        
        NSAnimationContext.runAnimationGroup({ context in
            context.duration = 0.3
            context.timingFunction = CAMediaTimingFunction(name: .easeInEaseOut)
            win.animator().setFrame(NSRect(x: x, y: y, width: notchWidth, height: newHeight), display: true)
        })
    }
}

struct NotchHUDView: View {
    let goal: Goal
    @ObservedObject var goalViewModel: GoalViewModel
    
    @State private var isExpanded = false
    @State private var showCaptureFlash = false
    @State private var timerCancellable: AnyCancellable?
    
    // Dimensions
    private let notchWidth: CGFloat = 250
    private let collapsedHeight: CGFloat = 40
    private let expandedHeight: CGFloat = 320
    
    var body: some View {
        VStack(spacing: 0) {
            // Notch Bar
            notchBar
                .frame(height: collapsedHeight)
                .background(
                    RoundedRectangle(cornerRadius: isExpanded ? 0 : 20)
                        .fill(showCaptureFlash ? Color.green.opacity(0.8) : Color.black.opacity(0.85))
                        .animation(.easeOut(duration: 0.25), value: showCaptureFlash)
                )
                .overlay(
                    RoundedRectangle(cornerRadius: isExpanded ? 0 : 20)
                        .stroke(Color.white.opacity(0.1), lineWidth: 1)
                )
                .onTapGesture {
                    toggleExpand()
                }
            
            // Expanded Content
            if isExpanded {
                expandedContent
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .frame(width: notchWidth, height: isExpanded ? expandedHeight : collapsedHeight)
        .onAppear {
            // Only start timer if goal is active
            guard goal.status == .active else {
                print("⏸️ Goal is not active, skipping timer")
                return
            }
            
            startTimer()
        }
        .onDisappear {
            stopTimer()
        }
        .onChange(of: goalViewModel.activeGoal) { _, newValue in
            if newValue == nil || newValue?.id != goal.id {
                stopTimer()
            }
        }
        .onChange(of: goalViewModel.lastCapturedType) { _, newValue in
            if newValue != nil {
                withAnimation {
                    showCaptureFlash = true
                }
                
                // Hide after brief flash
                DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) {
                    withAnimation {
                        showCaptureFlash = false
                    }
                }
            }
        }
        .onChange(of: isExpanded) { _, newValue in
            // Update window height
            Task { @MainActor in
                NotchHUDController.shared.updateHeight(newValue ? expandedHeight : collapsedHeight)
            }
        }
    }
    
    // MARK: - Notch Bar
    
    private var notchBar: some View {
        HStack(spacing: 8) {
            // Goal title and timer
            VStack(spacing: 2) {
                Text(goal.title)
                    .font(.system(size: 10, weight: .medium))
                    .foregroundColor(.white.opacity(0.7))
                    .lineLimit(1)
                
                let displayTime = goalViewModel.goals.first(where: { $0.id == goal.id })?.timeRemaining ?? goal.timeRemaining ?? 0
                Text(formatTime(displayTime))
                    .font(.system(size: 14, weight: .semibold, design: .monospaced))
                    .foregroundColor(.white)
                    .id(goalViewModel.timeUpdateCounter)
            }
            
            Spacer()
            
            // NEW badge if there are recent items
            if hasRecentItems {
                Text("NEW")
                    .font(.system(size: 8, weight: .bold))
                    .foregroundColor(.white)
                    .padding(.horizontal, 6)
                    .padding(.vertical, 3)
                    .background(
                        Capsule()
                            .fill(Color.blue.opacity(0.8))
                    )
            }
            
            // Item count badge
            if !goalViewModel.recentItems.isEmpty {
                ZStack {
                    Circle()
                        .fill(Color.white.opacity(0.2))
                        .frame(width: 20, height: 20)
                    
                    Text("\(goalViewModel.recentItems.count)")
                        .font(.system(size: 10, weight: .bold))
                        .foregroundColor(.white)
                }
            }
            
            // Expand/collapse indicator
            Image(systemName: isExpanded ? "chevron.up" : "chevron.down")
                .font(.system(size: 10, weight: .semibold))
                .foregroundColor(.white.opacity(0.6))
        }
        .padding(.horizontal, 16)
    }
    
    // Check if there are recent items (within last 5 minutes)
    private var hasRecentItems: Bool {
        let now = Date()
        return goalViewModel.recentItems.contains { item in
            let itemDate = item.createdAt.dateValue()
            let timeDiff = now.timeIntervalSince(itemDate)
            return timeDiff < 300 // 5 minutes
        }
    }
    
    // MARK: - Expanded Content
    
    private var expandedContent: some View {
        VStack(spacing: 0) {
            // Divider
            Rectangle()
                .fill(Color.white.opacity(0.1))
                .frame(height: 1)
            
            // Recent items section
            if goalViewModel.recentItems.isEmpty {
                // Empty state
                VStack(spacing: 12) {
                    Image(systemName: "tray")
                        .font(.system(size: 32))
                        .foregroundColor(.white.opacity(0.3))
                    
                    Text("No captures yet")
                        .font(.system(size: 12))
                        .foregroundColor(.white.opacity(0.5))
                    
                    Text("Copy text or images to capture")
                        .font(.system(size: 10))
                        .foregroundColor(.white.opacity(0.3))
                }
                .frame(maxWidth: .infinity, maxHeight: .infinity)
                .background(Color.black.opacity(0.85))
            } else {
                // Items list
                ScrollView {
                    VStack(spacing: 8) {
                        // Group items into new and old
                        let (newItems, oldItems) = categorizeItems()
                        
                        // New items section
                        if !newItems.isEmpty {
                            VStack(spacing: 8) {
                                // NEW label
                                HStack {
                                    Text("NEW")
                                        .font(.system(size: 8, weight: .bold))
                                        .foregroundColor(.white.opacity(0.5))
                                    Spacer()
                                }
                                
                                ForEach(newItems) { item in
                                    ItemCardView(item: item)
                                }
                            }
                        }
                        
                        // Old items section
                        if !oldItems.isEmpty {
                            VStack(spacing: 8) {
                                // OLD label
                                HStack {
                                    Text("OLD")
                                        .font(.system(size: 8, weight: .bold))
                                        .foregroundColor(.white.opacity(0.5))
                                    Spacer()
                                }
                                .padding(.top, newItems.isEmpty ? 0 : 8)
                                
                                ForEach(oldItems) { item in
                                    ItemCardView(item: item)
                                }
                            }
                        }
                    }
                    .padding(12)
                }
                .background(Color.black.opacity(0.85))
            }
            
            // Controls at bottom
            HStack(spacing: 16) {
                Button(action: {
                    stopGoal()
                }) {
                    HStack(spacing: 6) {
                        Image(systemName: "stop.fill")
                            .font(.system(size: 10))
                        Text("Stop")
                            .font(.system(size: 11, weight: .medium))
                    }
                    .foregroundColor(.white)
                    .padding(.horizontal, 12)
                    .padding(.vertical, 6)
                    .background(
                        RoundedRectangle(cornerRadius: 8)
                            .fill(Color.red.opacity(0.8))
                    )
                }
                .buttonStyle(.plain)
            }
            .padding(12)
            .background(Color.black.opacity(0.9))
        }
    }
    
    // Categorize items into new (within 5 minutes) and old
    private func categorizeItems() -> (new: [Item], old: [Item]) {
        let now = Date()
        var newItems: [Item] = []
        var oldItems: [Item] = []
        
        for item in goalViewModel.recentItems {
            let itemDate = item.createdAt.dateValue()
            let timeDiff = now.timeIntervalSince(itemDate)
            
            if timeDiff < 300 { // 5 minutes
                newItems.append(item)
            } else {
                oldItems.append(item)
            }
        }
        
        return (newItems, oldItems)
    }
    
    // MARK: - Helper Functions
    
    private func formatTime(_ seconds: TimeInterval) -> String {
        let minutes = Int(seconds) / 60
        let secs = Int(seconds) % 60
        return String(format: "%02d:%02d", minutes, secs)
    }
    
    private func toggleExpand() {
        withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) {
            isExpanded.toggle()
        }
    }
    
    private func startTimer() {
        stopTimer()
        
        let goalId = goal.id!
        let goalViewModelRef = goalViewModel
        
        let timerPublisher = Timer.publish(every: 1, on: .main, in: .common)
            .autoconnect()
        
        timerCancellable = timerPublisher
            .sink { [weak goalViewModelRef] _ in
                guard let goalViewModel = goalViewModelRef else {
                    return
                }
                
                guard let activeGoal = goalViewModel.activeGoal,
                      activeGoal.id == goalId,
                      activeGoal.status == .active else {
                    return
                }
                
                goalViewModel.timeUpdateCounter += 1
                
                let remaining = activeGoal.timeRemaining ?? 0
                if remaining <= 0 {
                    Task { @MainActor in
                        await goalViewModel.stopGoal(goalId: goalId)
                    }
                }
            }
    }
    
    private func stopTimer() {
        timerCancellable?.cancel()
        timerCancellable = nil
    }
    
    private func stopGoal() {
        stopTimer()
        
        print("🛑 Stop button pressed, stopping goal")
        
        Task { @MainActor in
            await goalViewModel.stopGoal(goalId: goal.id!)
            NotchHUDController.shared.hide()
        }
    }
}

