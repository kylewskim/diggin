import SwiftUI

struct HomeView: View {
    @EnvironmentObject var authViewModel: AuthViewModel
    @EnvironmentObject var goalViewModel: GoalViewModel
    @State private var showCreateGoal = false
    @State private var showStartGoal: Goal?

    private var userId: String {
        authViewModel.currentUserId ?? ""
    }

    var body: some View {
        HStack(spacing: 0) {
            // MARK: - Sidebar
            sidebar

            // MARK: - Content
            contentGrid
        }
        .frame(width: 1136, height: 700)
        .background(Color(hex: "f5f5f5"))
        .clipShape(RoundedRectangle(cornerRadius: 16))
        .ignoresSafeArea()
        .onAppear {
            if !userId.isEmpty {
                goalViewModel.loadGoals(userId: userId)
            }
        }
        .onChange(of: authViewModel.currentUserId) { _, newUserId in
            if let uid = newUserId {
                goalViewModel.loadGoals(userId: uid)
            }
        }
        .sheet(isPresented: $showCreateGoal) {
            if !userId.isEmpty {
                CreateGoalView(userId: userId)
                    .environmentObject(goalViewModel)
            }
        }
        .sheet(item: $showStartGoal) { goal in
            if !userId.isEmpty {
                StartGoalView(goal: goal, userId: userId)
                    .environmentObject(goalViewModel)
            }
        }
        .onChange(of: goalViewModel.activeGoal) { _, newValue in
            if let activeGoal = newValue {
                NotchHUDController.shared.show(goal: activeGoal, goalViewModel: goalViewModel)
            } else {
                NotchHUDController.shared.hide()
            }
        }
    }

    // MARK: - Sidebar

    private var sidebar: some View {
        VStack(alignment: .leading, spacing: 0) {
            // Traffic lights space + layout toggle (aligned with macOS traffic lights)
            HStack(spacing: 12) {
                // Space for traffic lights (they overlay here with hiddenTitleBar)
                Spacer()
                    .frame(width: 61)

                Button(action: {}) {
                    Image(systemName: "square.grid.2x2")
                        .font(.system(size: 12, weight: .semibold))
                        .foregroundColor(Color(hex: "4c4c4c"))
                }
                .buttonStyle(.plain)
                .frame(width: 36, height: 20)
            }
            .padding(.top, 7)
            .padding(.horizontal, 16)

            // Search bar
            HStack(spacing: 8) {
                Image(systemName: "magnifyingglass")
                    .font(.system(size: 14))
                    .foregroundColor(Color(hex: "a5a5a5"))
                TextField("Search", text: $goalViewModel.searchText)
                    .textFieldStyle(.plain)
                    .font(.system(size: 14))
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 8)
            .background(Color(hex: "f4f4f4"))
            .clipShape(RoundedRectangle(cornerRadius: 8))
            .padding(.top, 20)
            .padding(.horizontal, 16)

            // Navigation items
            VStack(spacing: 0) {
                sidebarNavItem(
                    icon: "house.fill",
                    title: "My Goals",
                    count: goalViewModel.myGoalsCount(userId: userId),
                    category: .myGoals
                )

                sidebarNavItem(
                    icon: "person.2",
                    title: "Shared with me",
                    count: goalViewModel.sharedGoalsCount(userId: userId),
                    category: .sharedWithMe
                )
            }
            .padding(.top, 14)
            .padding(.horizontal, 8)

            Spacer()

            // User profile
            HStack(spacing: 8) {
                if let photoURL = authViewModel.currentUserPhotoURL {
                    AsyncImage(url: photoURL) { phase in
                        switch phase {
                        case .success(let image):
                            image
                                .resizable()
                                .aspectRatio(contentMode: .fill)
                                .frame(width: 38, height: 38)
                                .clipShape(Circle())
                                .overlay(
                                    Circle()
                                        .stroke(Color(hex: "4b5563"), lineWidth: 1)
                                )
                        default:
                            Circle()
                                .fill(Color.gray.opacity(0.3))
                                .frame(width: 38, height: 38)
                        }
                    }
                } else {
                    Circle()
                        .fill(Color.gray.opacity(0.3))
                        .frame(width: 38, height: 38)
                }

                Text(authViewModel.currentUserDisplayName ?? "User")
                    .font(.system(size: 13, weight: .bold))
                    .foregroundColor(Color(hex: "0e0e0e"))
                    .lineLimit(1)
            }
            .padding(.horizontal, 16)
            .padding(.bottom, 20)
        }
        .frame(width: 240)
        .background(Color.white)
        .overlay(
            Rectangle()
                .frame(width: 1)
                .foregroundColor(Color(hex: "dddddd")),
            alignment: .trailing
        )
    }

    private func sidebarNavItem(icon: String, title: String, count: Int, category: GoalCategory) -> some View {
        Button(action: {
            goalViewModel.selectedCategory = category
        }) {
            HStack(spacing: 4) {
                Image(systemName: icon)
                    .font(.system(size: 13))
                    .frame(width: 24, height: 24)

                Text(title)
                    .font(.system(size: 14, weight: .medium))
                    .foregroundColor(Color(red: 0, green: 0, blue: 0, opacity: 0.85))

                Spacer()

                Text("\(count)")
                    .font(.system(size: 11, weight: .medium))
                    .foregroundColor(Color(hex: "c6c6c6"))
            }
            .padding(.horizontal, 8)
            .padding(.vertical, 8)
            .background(
                goalViewModel.selectedCategory == category
                    ? Color.gray.opacity(0.08)
                    : Color.clear
            )
            .clipShape(RoundedRectangle(cornerRadius: 8))
        }
        .buttonStyle(.plain)
    }

    // MARK: - Content Grid

    private var contentGrid: some View {
        GeometryReader { geometry in
            ScrollView {
                let filtered = goalViewModel.filteredGoals(userId: userId)

                LazyVGrid(
                    columns: Array(repeating: GridItem(.fixed(196), spacing: 24), count: 4),
                    spacing: 20
                ) {
                    // "Add a Goal" card
                    addGoalCard

                    // Goal cards
                    ForEach(filtered) { goal in
                        GoalCardView(goal: goal) {
                            showStartGoal = goal
                        }
                    }
                }
                .padding(.horizontal, 20)
                .frame(minHeight: geometry.size.height)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }

    private var addGoalCard: some View {
        Button(action: { showCreateGoal = true }) {
            VStack(spacing: 8) {
                Image(systemName: "plus")
                    .font(.system(size: 24, weight: .medium))
                    .foregroundColor(Color(hex: "7e7e7e"))

                Text("Add a Goal")
                    .font(.system(size: 12, weight: .medium))
                    .foregroundColor(Color(hex: "7e7e7e"))
            }
            .frame(width: 196, height: 196)
            .background(Color(hex: "e6e6e6"))
            .clipShape(RoundedRectangle(cornerRadius: 36))
            .shadow(color: Color.black.opacity(0.02), radius: 2, x: 0, y: 2)
            .shadow(color: Color.black.opacity(0.04), radius: 12, x: 0, y: 2)
        }
        .buttonStyle(.plain)
    }
}

#Preview {
    HomeView()
        .environmentObject(AuthViewModel())
        .environmentObject(GoalViewModel())
}
