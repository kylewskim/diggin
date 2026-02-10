import SwiftUI
import Combine

enum GoalCategory {
    case myGoals
    case sharedWithMe
}

class GoalViewModel: ObservableObject {
    @Published var goals: [Goal] = []
    @Published var activeGoal: Goal?
    @Published var recentItems: [Item] = []
    @Published var isLoading = false
    @Published var errorMessage: String?
    @Published var timeUpdateCounter: Int = 0 // Trigger view updates for timer
    @Published var searchText: String = ""
    @Published var selectedCategory: GoalCategory = .myGoals

    private let firestoreService: FirestoreService
    private let pasteboardService: PasteboardService
    private var cancellables = Set<AnyCancellable>()
    private var userCache: [String: User] = [:]
    
    init(firestoreService: FirestoreService = FirestoreService()) {
        self.firestoreService = firestoreService
        self.pasteboardService = PasteboardService(firestoreService: firestoreService)
    }
    
    func loadGoals(userId: String) {
        // Cancel previous subscriptions to avoid duplicate listeners
        cancellables.removeAll()
        
        isLoading = true
        errorMessage = nil
        
        firestoreService.getUserGoals(userId: userId)
            .receive(on: DispatchQueue.main)
            .sink(receiveCompletion: { [weak self] completion in
                self?.isLoading = false
                if case .failure(let error) = completion {
                    self?.errorMessage = error.localizedDescription
                    print("❌ Error loading goals: \(error.localizedDescription)")
                }
            }, receiveValue: { [weak self] goals in
                print("✅ Loaded \(goals.count) goals")
                self?.goals = goals
                self?.activeGoal = goals.first { $0.status == .active }
                self?.isLoading = false
            })
            .store(in: &cancellables)
    }
    
    @MainActor
    func createGoal(title: String, ownerId: String, memberEmails: [String] = []) async {
        isLoading = true
        errorMessage = nil
        
        do {
            _ = try await firestoreService.createGoal(
                title: title,
                ownerId: ownerId,
                memberEmails: memberEmails
            )
        } catch {
            errorMessage = error.localizedDescription
        }
        
        isLoading = false
    }
    
    @MainActor
    func startGoal(goalId: String, durationMin: Int, userId: String) async {
        isLoading = true
        errorMessage = nil
        
        do {
            // If there's an active goal with pasteboard capture, stop it first
            if pasteboardService.captureEnabled {
                print("🔄 Stopping existing pasteboard capture before restarting")
                pasteboardService.stopCapturing()
            }
            
            // If there's an active goal (different from the one we're starting), stop it
            if let activeGoal = activeGoal, activeGoal.id != goalId {
                print("🛑 Stopping previous active goal: \(activeGoal.id ?? "unknown")")
                try await firestoreService.stopGoal(goalId: activeGoal.id!)
            }
            
            try await firestoreService.startGoal(goalId: goalId, durationMin: durationMin)
            
            // Start pasteboard capturing
            pasteboardService.startCapturing(goalId: goalId, userId: userId)
            
            // Load recent items for this goal
            loadRecentItems(goalId: goalId)
            
            print("✅ Goal started/resumed: \(goalId)")
        } catch {
            errorMessage = error.localizedDescription
            print("❌ Error starting goal: \(error.localizedDescription)")
        }
        
        isLoading = false
    }
    
    func loadRecentItems(goalId: String) {
        // Cancel any existing items subscription
        firestoreService.getRecentItems(goalId: goalId, limit: 3)
            .receive(on: DispatchQueue.main)
            .sink(receiveCompletion: { completion in
                if case .failure(let error) = completion {
                    print("❌ Error loading recent items: \(error.localizedDescription)")
                }
            }, receiveValue: { [weak self] items in
                print("✅ Loaded \(items.count) recent items")
                self?.recentItems = items
            })
            .store(in: &cancellables)
    }
    
    @MainActor
    func stopGoal(goalId: String) async {
        isLoading = true
        errorMessage = nil
        
        do {
            // Stop pasteboard capturing first
            if pasteboardService.captureEnabled {
                print("🛑 Stopping pasteboard capture")
                pasteboardService.stopCapturing()
            }
            
            try await firestoreService.stopGoal(goalId: goalId)
            print("✅ Goal stopped: \(goalId)")
            
            // Clear active goal and recent items
            activeGoal = nil
            recentItems = []
        } catch {
            errorMessage = error.localizedDescription
            print("❌ Error stopping goal: \(error.localizedDescription)")
        }
        
        isLoading = false
    }
    
    var pasteboardCaptureEnabled: Bool {
        pasteboardService.captureEnabled
    }

    var lastCapturedType: ItemType? {
        pasteboardService.lastCapturedType
    }

    // MARK: - Filtering & Search

    func filteredGoals(userId: String) -> [Goal] {
        var result = goals

        switch selectedCategory {
        case .myGoals:
            result = result.filter { $0.ownerId == userId }
        case .sharedWithMe:
            result = result.filter { $0.ownerId != userId }
        }

        if !searchText.isEmpty {
            result = result.filter {
                $0.title.localizedCaseInsensitiveContains(searchText)
            }
        }

        return result
    }

    func myGoalsCount(userId: String) -> Int {
        goals.filter { $0.ownerId == userId }.count
    }

    func sharedGoalsCount(userId: String) -> Int {
        goals.filter { $0.ownerId != userId }.count
    }

    // MARK: - User Cache

    @MainActor
    func fetchUser(userId: String) async -> User? {
        if let cached = userCache[userId] {
            return cached
        }
        do {
            if let user = try await firestoreService.getUser(userId: userId) {
                userCache[userId] = user
                return user
            }
        } catch {
            print("❌ Error fetching user \(userId): \(error.localizedDescription)")
        }
        return nil
    }

    func cachedUser(userId: String) -> User? {
        userCache[userId]
    }
}

