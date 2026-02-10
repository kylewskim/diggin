import Foundation
import FirebaseFirestore

struct Item: Identifiable, Codable {
    @DocumentID var id: String?
    var goalId: String
    var type: ItemType
    var text: String?
    var imagePath: String?
    var thumbPath: String?
    var sourceApp: String?
    var sourceURL: String?
    var sourceAppIcon: String?
    var addedBy: String
    var addedVia: AddedVia
    var createdAt: Timestamp
    
    enum CodingKeys: String, CodingKey {
        case id
        case goalId
        case type
        case text
        case imagePath
        case thumbPath
        case sourceApp
        case sourceURL
        case sourceAppIcon
        case addedBy
        case addedVia
        case createdAt
    }
}

enum ItemType: String, Codable {
    case text
    case image
}

enum AddedVia: String, Codable {
    case captured
    case manual
}

