import SwiftUI
import FirebaseFirestore

struct GoalCardView: View {
    let goal: Goal
    let onTap: () -> Void
    @EnvironmentObject var goalViewModel: GoalViewModel

    @State private var collaborators: [User] = []

    var body: some View {
        Button(action: onTap) {
            VStack(alignment: .leading, spacing: 0) {
                // Title
                Text(goal.title)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(.black)
                    .lineLimit(2)
                    .multilineTextAlignment(.leading)
                    .padding(.top, 28)
                    .padding(.horizontal, 20)

                // Last modified date
                Text(formatDate(goal.updatedAt))
                    .font(.system(size: 11, weight: .regular))
                    .foregroundColor(Color(hex: "565656"))
                    .padding(.top, 12)
                    .padding(.horizontal, 20)

                Spacer()

                // Collaborator avatars (overlapping)
                if !collaborators.isEmpty {
                    HStack(spacing: -11) {
                        ForEach(Array(collaborators.prefix(4).enumerated()), id: \.offset) { index, user in
                            UserAvatarView(user: user, size: 38)
                                .overlay(
                                    Circle()
                                        .stroke(Color.white, lineWidth: 2)
                                )
                                .zIndex(Double(4 - index))
                        }
                    }
                    .padding(.horizontal, 20)
                    .padding(.bottom, 24)
                }
            }
            .frame(width: 196, height: 196)
            .background(Color.white)
            .clipShape(RoundedRectangle(cornerRadius: 36))
            .shadow(color: Color.black.opacity(0.02), radius: 2, x: 0, y: 2)
            .shadow(color: Color.black.opacity(0.04), radius: 12, x: 0, y: 2)
        }
        .buttonStyle(.plain)
        .task {
            await loadCollaborators()
        }
    }

    private func formatDate(_ timestamp: Timestamp) -> String {
        let date = timestamp.dateValue()
        let formatter = DateFormatter()
        formatter.dateFormat = "MMMM d, yyyy HH:mm"
        return formatter.string(from: date)
    }

    private func loadCollaborators() async {
        var users: [User] = []
        for memberId in goal.members.prefix(4) {
            if let user = await goalViewModel.fetchUser(userId: memberId) {
                users.append(user)
            }
        }
        collaborators = users
    }
}
