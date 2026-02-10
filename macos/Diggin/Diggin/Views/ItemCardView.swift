import SwiftUI
import FirebaseStorage
import FirebaseFirestore

struct ItemCardView: View {
    let item: Item
    @State private var imageURL: URL?
    @State private var isLoadingImage = false
    
    var body: some View {
        HStack(spacing: 0) {
            // Content
            VStack(alignment: .leading, spacing: 4) {
                if item.type == .text, let text = item.text {
                    Text(text)
                        .font(.system(size: 11, weight: .medium))
                        .lineLimit(2)
                        .foregroundColor(.white)
                } else {
                    Text("Image")
                        .font(.system(size: 11, weight: .semibold))
                        .foregroundColor(.white)
                }
                
                // Timestamp
                Text(formatTimestamp(item.createdAt))
                    .font(.system(size: 9))
                    .foregroundColor(.white.opacity(0.6))
            }
            .padding(.leading, 12)
            .padding(.vertical, 12)
            
            Spacer()
            
            // Thumbnail on right
            if item.type == .image {
                if let imageURL = imageURL {
                    AsyncImage(url: imageURL) { phase in
                        switch phase {
                        case .empty:
                            ProgressView()
                                .frame(width: 50, height: 50)
                        case .success(let image):
                            image
                                .resizable()
                                .aspectRatio(contentMode: .fill)
                                .frame(width: 50, height: 50)
                                .clipped()
                        case .failure:
                            Image(systemName: "photo")
                                .font(.title3)
                                .foregroundColor(.white.opacity(0.5))
                                .frame(width: 50, height: 50)
                        @unknown default:
                            EmptyView()
                        }
                    }
                } else {
                    ProgressView()
                        .frame(width: 50, height: 50)
                }
            } else {
                // Text item icon
                Image(systemName: "doc.text.fill")
                    .font(.title2)
                    .foregroundColor(.white.opacity(0.5))
                    .frame(width: 50, height: 50)
            }
        }
        .frame(height: 60)
        .background(
            RoundedRectangle(cornerRadius: 12)
                .fill(
                    LinearGradient(
                        colors: isRecent ? [Color.pink, Color.orange] : [Color.gray.opacity(0.3), Color.gray.opacity(0.2)],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
        )
        .overlay(
            RoundedRectangle(cornerRadius: 12)
                .stroke(Color.white.opacity(0.1), lineWidth: 0.5)
        )
        .onAppear {
            if item.type == .image, let imagePath = item.imagePath {
                loadImageURL(path: imagePath)
            }
        }
    }
    
    // Check if item is recent (within last 5 minutes)
    private var isRecent: Bool {
        let itemDate = item.createdAt.dateValue()
        let now = Date()
        let timeDiff = now.timeIntervalSince(itemDate)
        return timeDiff < 300 // 5 minutes
    }
    
    private func formatTimestamp(_ timestamp: Timestamp) -> String {
        let date = timestamp.dateValue()
        let formatter = DateFormatter()
        formatter.dateFormat = "HH:mm, dd.MM"
        return formatter.string(from: date)
    }
    
    private func loadImageURL(path: String) {
        isLoadingImage = true
        Task {
            do {
                let url = try await Storage.storage().reference().child(path).downloadURL()
                await MainActor.run {
                    self.imageURL = url
                    self.isLoadingImage = false
                }
            } catch {
                print("❌ Error loading image URL: \(error)")
                await MainActor.run {
                    self.isLoadingImage = false
                }
            }
        }
    }
}

