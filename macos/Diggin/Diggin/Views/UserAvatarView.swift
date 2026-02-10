import SwiftUI

struct UserAvatarView: View {
    let user: User?
    let size: CGFloat

    var body: some View {
        if let photoURLString = user?.photoURL,
           let url = URL(string: photoURLString) {
            AsyncImage(url: url) { phase in
                switch phase {
                case .success(let image):
                    image
                        .resizable()
                        .aspectRatio(contentMode: .fill)
                        .frame(width: size, height: size)
                        .clipShape(Circle())
                default:
                    fallbackAvatar
                }
            }
        } else {
            fallbackAvatar
        }
    }

    private var fallbackAvatar: some View {
        Circle()
            .fill(Color.blue.opacity(0.3))
            .frame(width: size, height: size)
            .overlay(
                Text(initials)
                    .font(.system(size: size * 0.4, weight: .medium))
                    .foregroundColor(.white)
            )
    }

    private var initials: String {
        if let name = user?.displayName, !name.isEmpty {
            return String(name.prefix(1)).uppercased()
        }
        return "?"
    }
}
