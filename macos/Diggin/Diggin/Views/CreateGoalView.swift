import SwiftUI

struct CreateGoalView: View {
    let userId: String
    @EnvironmentObject var goalViewModel: GoalViewModel
    @Environment(\.dismiss) var dismiss
    
    @State private var title = ""
    @State private var memberEmails = ""
    
    var body: some View {
        VStack(spacing: 20) {
            // Header
            Text("Create New Goal")
                .font(.title2)
                .fontWeight(.bold)
            
            // Form
            Form {
                Section {
                    TextField("Title", text: $title)
                        .textFieldStyle(.roundedBorder)
                }
                
                Section {
                    TextField("Invite members (comma-separated emails)", text: $memberEmails)
                        .textFieldStyle(.roundedBorder)
                    
                    Text("Optional")
                        .font(.caption)
                        .foregroundColor(.secondary)
                }
            }
            .padding()
            
            Text("You'll set the duration when you start a session")
                .font(.caption)
                .foregroundColor(.secondary)
            
            // Buttons
            HStack {
                Button("Cancel") {
                    dismiss()
                }
                .keyboardShortcut(.cancelAction)
                
                Spacer()
                
                Button("Create") {
                    createGoal()
                }
                .keyboardShortcut(.defaultAction)
                .disabled(title.isEmpty)
            }
            .padding()
        }
        .frame(width: 400, height: 300)
    }
    
    private func createGoal() {
        let emails = memberEmails
            .split(separator: ",")
            .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
            .filter { !$0.isEmpty }
        
        Task {
            await goalViewModel.createGoal(
                title: title,
                ownerId: userId,
                memberEmails: emails
            )
            
            await MainActor.run {
                dismiss()
            }
        }
    }
}

#Preview {
    CreateGoalView(userId: "user123")
        .environmentObject(GoalViewModel())
}

