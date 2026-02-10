import Foundation
import FirebaseFirestore

struct User: Identifiable, Codable {
    @DocumentID var id: String?
    var displayName: String
    var email: String
    var photoURL: String?
    var createdAt: Timestamp
    
    enum CodingKeys: String, CodingKey {
        case id
        case displayName
        case email
        case photoURL
        case createdAt
    }
}

