import Foundation
import Combine
import FirebaseCore
import FirebaseAuth
import FirebaseFirestore
import GoogleSignIn

class AuthService: ObservableObject {
    @Published var currentUser: FirebaseAuth.User?
    
    // Lazy properties to ensure Firebase is initialized before use
    private var auth: Auth {
        guard FirebaseApp.app() != nil else {
            fatalError("Firebase must be configured before accessing Auth. Call FirebaseApp.configure() first.")
        }
        return Auth.auth()
    }
    
    private var db: Firestore {
        guard FirebaseApp.app() != nil else {
            fatalError("Firebase must be configured before accessing Firestore. Call FirebaseApp.configure() first.")
        }
        return Firestore.firestore()
    }
    
    init() {
        // Ensure Firebase is initialized
        guard FirebaseApp.app() != nil else {
            fatalError("Firebase must be configured before creating AuthService. Call FirebaseApp.configure() in DigginApp.init()")
        }
        
        self.currentUser = auth.currentUser
        
        // Listen for auth state changes
        auth.addStateDidChangeListener { [weak self] _, user in
            self?.currentUser = user
        }
    }
    
    func signInWithGoogle() async throws {
        // Get the client ID from Firebase configuration
        guard let clientID = FirebaseApp.app()?.options.clientID else {
            throw AuthError.missingClientID
        }
        
        // Configure Google Sign In
        let config = GIDConfiguration(clientID: clientID)
        GIDSignIn.sharedInstance.configuration = config
        
        // Get the presenting window
        guard let window = NSApplication.shared.windows.first else {
            throw AuthError.noWindow
        }
        
        // Start the sign in flow
        let result = try await GIDSignIn.sharedInstance.signIn(withPresenting: window)
        
        guard let idToken = result.user.idToken?.tokenString else {
            throw AuthError.missingToken
        }
        
        let accessToken = result.user.accessToken.tokenString
        
        // Create Firebase credential
        let credential = GoogleAuthProvider.credential(withIDToken: idToken, accessToken: accessToken)
        
        // Sign in to Firebase
        let authResult = try await auth.signIn(with: credential)
        
        // Create or update user document
        try await createOrUpdateUser(authResult.user)
    }
    
    func signOut() throws {
        try auth.signOut()
        GIDSignIn.sharedInstance.signOut()
    }
    
    private func createOrUpdateUser(_ firebaseUser: FirebaseAuth.User) async throws {
        let userRef = db.collection("users").document(firebaseUser.uid)
        
        let userData: [String: Any] = [
            "displayName": firebaseUser.displayName ?? "Unknown User",
            "email": firebaseUser.email ?? "",
            "photoURL": firebaseUser.photoURL?.absoluteString as Any,
            "createdAt": FieldValue.serverTimestamp()
        ]
        
        try await userRef.setData(userData, merge: true)
    }
}

enum AuthError: LocalizedError {
    case missingClientID
    case noWindow
    case missingToken
    
    var errorDescription: String? {
        switch self {
        case .missingClientID:
            return "Missing Firebase client ID"
        case .noWindow:
            return "No window available for sign in"
        case .missingToken:
            return "Missing authentication token"
        }
    }
}

