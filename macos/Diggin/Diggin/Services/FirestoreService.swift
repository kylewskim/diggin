import Foundation
import FirebaseFirestore
import FirebaseStorage
import Combine

class FirestoreService: ObservableObject {
    private let db = Firestore.firestore()
    private let storage = Storage.storage()
    
    // MARK: - Goals
    
    func createGoal(title: String, ownerId: String, memberEmails: [String] = []) async throws -> String {
        let members = [ownerId] // Start with owner, would need to resolve emails to userIds
        
        let goalData: [String: Any] = [
            "title": title,
            "ownerId": ownerId,
            "members": members,
            "startedAt": NSNull(),
            "endsAt": NSNull(),
            "createdAt": FieldValue.serverTimestamp(),
            "updatedAt": FieldValue.serverTimestamp()
        ]
        
        let docRef = try await db.collection("goals").addDocument(data: goalData)
        return docRef.documentID
    }
    
    func startGoal(goalId: String, durationMin: Int) async throws {
        let goalRef = db.collection("goals").document(goalId)
        
        let now = Timestamp(date: Date())
        let endsAt = Timestamp(date: Date().addingTimeInterval(TimeInterval(durationMin * 60)))
        
        try await goalRef.updateData([
            "startedAt": now,
            "endsAt": endsAt,
            "updatedAt": FieldValue.serverTimestamp()
        ])
    }
    
    func stopGoal(goalId: String) async throws {
        let goalRef = db.collection("goals").document(goalId)
        
        try await goalRef.updateData([
            "endsAt": Timestamp(date: Date()),
            "updatedAt": FieldValue.serverTimestamp()
        ])
    }
    
    func getUserGoals(userId: String) -> AnyPublisher<[Goal], Error> {
        let query = db.collection("goals")
            .whereField("members", arrayContains: userId)
            .order(by: "createdAt", descending: true)
        
        return Publishers.QuerySnapshotPublisher(query: query)
            .map { snapshot in
                snapshot.documents.compactMap { document in
                    try? document.data(as: Goal.self)
                }
            }
            .eraseToAnyPublisher()
    }
    
    func observeGoal(goalId: String) -> AnyPublisher<Goal?, Error> {
        let docRef = db.collection("goals").document(goalId)
        
        return Publishers.DocumentSnapshotPublisher(reference: docRef)
            .map { snapshot in
                try? snapshot.data(as: Goal.self)
            }
            .eraseToAnyPublisher()
    }
    
    // MARK: - Users

    func getUser(userId: String) async throws -> User? {
        let doc = try await db.collection("users").document(userId).getDocument()
        return try? doc.data(as: User.self)
    }

    // MARK: - Items
    
    func createTextItem(goalId: String, text: String, userId: String, sourceApp: String?, sourceURL: String?, sourceAppIcon: String?) async throws -> String {
        let itemData: [String: Any] = [
            "goalId": goalId,
            "type": ItemType.text.rawValue,
            "text": text,
            "imagePath": NSNull(),
            "thumbPath": NSNull(),
            "sourceApp": sourceApp ?? NSNull(),
            "sourceURL": sourceURL ?? NSNull(),
            "sourceAppIcon": sourceAppIcon ?? NSNull(),
            "addedBy": userId,
            "addedVia": AddedVia.captured.rawValue,
            "createdAt": FieldValue.serverTimestamp()
        ]
        
        let docRef = try await db.collection("goals").document(goalId).collection("items").addDocument(data: itemData)
        return docRef.documentID
    }
    
    func createImageItem(goalId: String, imageData: Data, userId: String, sourceApp: String?, sourceURL: String?, sourceAppIcon: String?) async throws -> String {
        // Upload image to storage
        let filename = "\(Date().timeIntervalSince1970)_\(UUID().uuidString).png"
        let imagePath = "images/\(goalId)/\(filename)"
        let storageRef = storage.reference().child(imagePath)
        
        _ = try await storageRef.putDataAsync(imageData)
        
        // Create item document
        let itemData: [String: Any] = [
            "goalId": goalId,
            "type": ItemType.image.rawValue,
            "text": NSNull(),
            "imagePath": imagePath,
            "thumbPath": imagePath, // Use same for now
            "sourceApp": sourceApp ?? NSNull(),
            "sourceURL": sourceURL ?? NSNull(),
            "sourceAppIcon": sourceAppIcon ?? NSNull(),
            "addedBy": userId,
            "addedVia": AddedVia.captured.rawValue,
            "createdAt": FieldValue.serverTimestamp()
        ]
        
        let docRef = try await db.collection("goals").document(goalId).collection("items").addDocument(data: itemData)
        return docRef.documentID
    }
    
    func getRecentItems(goalId: String, limit: Int = 3) -> AnyPublisher<[Item], Error> {
        let query = db.collection("goals").document(goalId).collection("items")
            .order(by: "createdAt", descending: true)
            .limit(to: limit)
        
        return Publishers.QuerySnapshotPublisher(query: query)
            .map { snapshot in
                snapshot.documents.compactMap { document -> Item? in
                    guard var item = try? document.data(as: Item.self) else {
                        return nil
                    }
                    // Firestore @DocumentID should auto-populate, but ensure it's set
                    if item.id == nil {
                        item.id = document.documentID
                    }
                    return item
                }
            }
            .eraseToAnyPublisher()
    }
    
    func getImageURL(path: String) async throws -> URL {
        let storageRef = storage.reference().child(path)
        return try await storageRef.downloadURL()
    }
    
    // MARK: - App Icon Upload
    
    func uploadAppIcon(appName: String, iconData: Data) async throws -> String {
        // Use app name as filename (sanitized)
        let sanitizedAppName = appName.replacingOccurrences(of: " ", with: "_").lowercased()
        let iconPath = "app-icons/\(sanitizedAppName).png"
        let storageRef = storage.reference().child(iconPath)
        
        // Check if icon already exists
        do {
            _ = try await storageRef.getMetadata()
            // Icon already exists, return path
            return iconPath
        } catch {
            // Icon doesn't exist, upload it
            _ = try await storageRef.putDataAsync(iconData)
            return iconPath
        }
    }
}

// MARK: - Combine Publishers

extension Publishers {
    struct QuerySnapshotPublisher: Publisher {
        typealias Output = QuerySnapshot
        typealias Failure = Error
        
        let query: Query
        
        func receive<S>(subscriber: S) where S : Subscriber, Failure == S.Failure, Output == S.Input {
            let subscription = QuerySnapshotSubscription(subscriber: subscriber, query: query)
            subscriber.receive(subscription: subscription)
        }
    }
    
    struct DocumentSnapshotPublisher: Publisher {
        typealias Output = DocumentSnapshot
        typealias Failure = Error
        
        let reference: DocumentReference
        
        func receive<S>(subscriber: S) where S : Subscriber, Failure == S.Failure, Output == S.Input {
            let subscription = DocumentSnapshotSubscription(subscriber: subscriber, reference: reference)
            subscriber.receive(subscription: subscription)
        }
    }
}

final class QuerySnapshotSubscription<S: Subscriber>: Subscription where S.Input == QuerySnapshot, S.Failure == Error {
    private var subscriber: S?
    private var listener: ListenerRegistration?
    
    init(subscriber: S, query: Query) {
        self.subscriber = subscriber
        self.listener = query.addSnapshotListener { snapshot, error in
            if let error = error {
                subscriber.receive(completion: .failure(error))
            } else if let snapshot = snapshot {
                _ = subscriber.receive(snapshot)
            }
        }
    }
    
    func request(_ demand: Subscribers.Demand) {}
    
    func cancel() {
        listener?.remove()
        listener = nil
        subscriber = nil
    }
}

final class DocumentSnapshotSubscription<S: Subscriber>: Subscription where S.Input == DocumentSnapshot, S.Failure == Error {
    private var subscriber: S?
    private var listener: ListenerRegistration?
    
    init(subscriber: S, reference: DocumentReference) {
        self.subscriber = subscriber
        self.listener = reference.addSnapshotListener { snapshot, error in
            if let error = error {
                subscriber.receive(completion: .failure(error))
            } else if let snapshot = snapshot {
                _ = subscriber.receive(snapshot)
            }
        }
    }
    
    func request(_ demand: Subscribers.Demand) {}
    
    func cancel() {
        listener?.remove()
        listener = nil
        subscriber = nil
    }
}

