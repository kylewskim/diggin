import SwiftUI

struct StartGoalView: View {
    let goal: Goal
    let userId: String
    @EnvironmentObject var goalViewModel: GoalViewModel
    @Environment(\.dismiss) var dismiss
    
    @State private var durationMin = "60"
    
    var body: some View {
        VStack(spacing: 24) {
            // Icon
            Image(systemName: "play.circle.fill")
                .font(.system(size: 60))
                .foregroundColor(.blue)
            
            // Title - Change based on goal status
            Text(goal.status == .upcoming ? "Start Goal" : goal.status == .active ? "Restart Goal" : "Resume Goal")
                .font(.title)
                .fontWeight(.bold)
            
            // Goal info
            VStack(spacing: 12) {
                Text(goal.title)
                    .font(.title3)
                    .multilineTextAlignment(.center)
                
                // Duration input
                HStack {
                    Text("Duration:")
                        .font(.subheadline)
                    
                    TextField("Minutes", text: $durationMin)
                        .textFieldStyle(.roundedBorder)
                        .frame(width: 80)
                        .multilineTextAlignment(.center)
                    
                    Text("minutes")
                        .font(.subheadline)
                        .foregroundColor(.secondary)
                }
                
                if goal.status == .active {
                    Text("This goal is currently active. Restarting will create a new session.")
                        .font(.caption)
                        .foregroundColor(.orange)
                        .multilineTextAlignment(.center)
                } else if goal.status == .completed {
                    Text("Resuming this completed goal will start a new session.")
                        .font(.caption)
                        .foregroundColor(.secondary)
                        .multilineTextAlignment(.center)
                } else {
                    Text("Pasteboard capturing will be enabled")
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
            }
            
            // Buttons
            HStack(spacing: 16) {
                Button("Cancel") {
                    dismiss()
                }
                .keyboardShortcut(.cancelAction)
                
                Button(goal.status == .upcoming ? "Start" : goal.status == .active ? "Restart" : "Resume") {
                    startGoal()
                }
                .keyboardShortcut(.defaultAction)
                .buttonStyle(.borderedProminent)
                .disabled(Int(durationMin) == nil || Int(durationMin) ?? 0 <= 0)
            }
            .padding(.top)
        }
        .padding(32)
        .frame(width: 400, height: 380)
    }
    
    private func startGoal() {
        guard let duration = Int(durationMin), duration > 0 else { return }
        
        Task {
            await goalViewModel.startGoal(
                goalId: goal.id!,
                durationMin: duration,
                userId: userId
            )
            
            await MainActor.run {
                dismiss()
            }
        }
    }
}

