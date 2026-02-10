import SwiftUI
import Combine
import FirebaseAuth

class AuthViewModel: ObservableObject {
    @Published var isAuthenticated = false
    @Published var currentUserId: String?
    @Published var currentUserDisplayName: String?
    @Published var currentUserPhotoURL: URL?
    @Published var isLoading = false
    @Published var errorMessage: String?
    
    private let authService: AuthService
    private var cancellables = Set<AnyCancellable>()
    
    init(authService: AuthService = AuthService()) {
        self.authService = authService
        
        // Observe auth state
        authService.$currentUser
            .map { $0 != nil }
            .assign(to: &$isAuthenticated)
        
        authService.$currentUser
            .map { $0?.uid }
            .assign(to: &$currentUserId)

        authService.$currentUser
            .map { $0?.displayName }
            .assign(to: &$currentUserDisplayName)

        authService.$currentUser
            .map { $0?.photoURL }
            .assign(to: &$currentUserPhotoURL)
    }
    
    @MainActor
    func signInWithGoogle() async {
        isLoading = true
        errorMessage = nil
        
        do {
            try await authService.signInWithGoogle()
        } catch {
            errorMessage = error.localizedDescription
        }
        
        isLoading = false
    }
    
    @MainActor
    func signOut() {
        do {
            try authService.signOut()
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

