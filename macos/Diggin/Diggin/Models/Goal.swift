import Foundation
import FirebaseFirestore

struct Goal: Identifiable, Codable, Equatable {
    @DocumentID var id: String?
    var title: String
    var ownerId: String
    var members: [String]
    var startedAt: Timestamp?
    var endsAt: Timestamp?
    var createdAt: Timestamp
    var updatedAt: Timestamp
    
    var status: GoalStatus {
        guard let startedAt = startedAt else {
            return .upcoming
        }
        
        guard let endsAt = endsAt else {
            return .completed
        }
        
        let now = Date()
        let endsAtDate = endsAt.dateValue()
        
        return now < endsAtDate ? .active : .completed
    }
    
    var timeRemaining: TimeInterval? {
        guard status == .active, let endsAt = endsAt else {
            return nil
        }
        
        let now = Date()
        let endsAtDate = endsAt.dateValue()
        return max(0, endsAtDate.timeIntervalSince(now))
    }
    
    enum CodingKeys: String, CodingKey {
        case id
        case title
        case ownerId
        case members
        case startedAt
        case endsAt
        case createdAt
        case updatedAt
    }
}

enum GoalStatus {
    case upcoming
    case active
    case completed
}
