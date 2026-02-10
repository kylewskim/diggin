# Diggin Architecture

Technical architecture and design decisions for the Diggin project.

## System Overview

Diggin is a dual-client application with a shared Firebase backend:

```
┌─────────────────┐         ┌──────────────────┐
│   macOS App     │         │    Web App       │
│   (Swift/UI)    │         │  (React/Vite)    │
└────────┬────────┘         └────────┬─────────┘
         │                           │
         └───────────┬───────────────┘
                     │
         ┌───────────▼────────────┐
         │   Firebase Backend     │
         │  - Auth                │
         │  - Firestore           │
         │  - Storage             │
         │  - (Cloud Functions)   │
         └────────────────────────┘
```

## Data Model

### Core Entities

#### Goal
Top-level organizational unit. Represents a focused work session.

```typescript
{
  id: string
  title: string
  ownerId: string
  members: string[]
  durationMin: number
  startedAt: Timestamp | null
  endsAt: Timestamp | null
  createdAt: Timestamp
  updatedAt: Timestamp
}
```

#### Item
Content captured or manually added during a goal.

```typescript
{
  id: string
  goalId: string  // Parent reference
  type: "text" | "image"
  text: string | null
  imagePath: string | null
  thumbPath: string | null
  sourceApp: string | null
  sourceURL: string | null
  addedBy: string  // userId
  addedVia: "captured" | "manual"
  createdAt: Timestamp
}
```

#### Canvas Element
Positioned items on the web canvas.

```typescript
{
  id: string
  goalId: string  // Parent reference
  itemId: string | null  // Reference to Item
  kind: "item" | "shape" | "text"
  x: number
  y: number
  width: number
  height: number
  rotation: number
  zIndex: number
  groupId: string | null
  style: Record<string, unknown>
  createdAt: Timestamp
  updatedAt: Timestamp
}
```

### Relationships

```
Goal (1) ──┬── (N) Item
           └── (N) CanvasElement ──> (1) Item
```

## Web App Architecture

### Tech Stack

- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Routing**: React Router
- **State Management**:
  - Client state: Zustand
  - Server state: TanStack Query
- **UI**: shadcn/ui + Tailwind CSS
- **Canvas**: Konva (React Konva)
- **Drag & Drop**: dnd-kit

### Folder Structure

```
web/src/
├── components/        # React components
│   ├── ui/           # shadcn/ui primitives
│   └── canvas/       # Canvas-specific components
├── pages/            # Route pages
├── hooks/            # Custom React hooks
├── lib/              # Utilities and config
├── services/         # API/Firebase layer
├── stores/           # Zustand stores
├── types/            # TypeScript types
└── providers/        # Context providers
```

### State Management Strategy

**Local UI State** → `useState`, `useReducer`
- Form inputs, toggles, UI flags

**Client State** → Zustand
- Canvas mode (team/personal)
- Selected elements
- Split view state

**Server State** → TanStack Query + Firestore Real-time
- Goals, Items, Canvas Elements
- Uses Firestore `onSnapshot` for real-time updates
- TanStack Query manages cache and optimistic updates

### Canvas Implementation

Uses **Konva** for 2D canvas rendering:

1. `<Stage>` - Root canvas container
2. `<Layer>` - Groups elements
3. `<Group>` - Individual draggable elements
4. Konva handles drag, resize, and transform

Position updates are **throttled** to 10 Hz to reduce Firestore writes.

### Real-time Sync

All Firestore queries use `onSnapshot` listeners:

```typescript
onSnapshot(query, (snapshot) => {
  // Update local state
  setData(snapshot.docs.map(doc => doc.data()))
})
```

Changes propagate instantly across all connected clients.

## macOS App Architecture

### Tech Stack

- **Language**: Swift 5.9+
- **UI**: SwiftUI
- **Architecture**: MVVM
- **Async**: Combine + async/await
- **Firebase**: Firebase iOS SDK
- **Auth**: GoogleSignIn for iOS

### Folder Structure

```
macos/Diggin/
├── Models/           # Data models
├── ViewModels/       # MVVM view models
├── Views/            # SwiftUI views
├── Services/         # Business logic
└── DigginApp.swift   # App entry point
```

### MVVM Pattern

**Model** → Plain structs conforming to `Codable`
- `Goal`, `Item`, `User`

**ViewModel** → `ObservableObject` classes
- `AuthViewModel`, `GoalViewModel`
- Business logic and state management
- Publishes changes via `@Published`

**View** → SwiftUI views
- Declarative UI
- Observes ViewModels via `@EnvironmentObject` or `@ObservedObject`

### Services Layer

**AuthService**
- Firebase Auth integration
- Google Sign In flow
- Session management

**FirestoreService**
- Firestore CRUD operations
- Real-time listeners using Combine publishers
- Type-safe query builders

**PasteboardService**
- Polls `NSPasteboard` every 500ms
- Extracts content and metadata
- Deduplicates via SHA256 hashing
- Uploads to Firebase

### Pasteboard Capture Flow

```
1. Timer (500ms) → Check NSPasteboard.changeCount
2. If changed → Extract content (text/image)
3. Get frontmost app via NSWorkspace
4. If browser → Run AppleScript to get URL
5. Hash content for deduplication
6. Upload to Firebase (Storage for images, Firestore for metadata)
7. Show feedback in Floating HUD
```

### Floating HUD

Implemented as a separate `NSWindow`:

```swift
- styleMask: .borderless, .nonactivatingPanel
- level: .floating (always on top)
- collectionBehavior: .canJoinAllSpaces, .stationary
- isMovableByWindowBackground: true
```

Updates every second with countdown timer.

## Firebase Backend

### Authentication

- Google OAuth only
- User documents auto-created on first sign-in
- Session managed by Firebase SDK

### Firestore Schema

```
/users/{userId}
/goals/{goalId}
/goals/{goalId}/items/{itemId}
/goals/{goalId}/canvas/{elementId}
```

### Security Rules

**Principle**: Membership-based access control

- Goals readable by members or owner
- Items/Canvas writable by goal members
- Users can only write their own user doc

See `firebase/firestore.rules` for full implementation.

### Storage Structure

```
/images/{goalId}/{itemId}.png
/thumbs/{goalId}/{itemId}.jpg
```

Access controlled by Firestore membership checks.

### Indexes

Required composite indexes:
1. `goals`: `members` (array) + `createdAt` (desc)
2. `items`: `goalId` (asc) + `createdAt` (desc)
3. `canvas`: `goalId` (asc) + `zIndex` (asc)

## Cross-Platform Considerations

### Shared Concepts

Both clients implement identical:
- Authentication flow
- Data models (TypeScript ↔ Swift Codable)
- Real-time sync patterns
- User permissions

### Platform-Specific Features

**macOS Only**:
- Pasteboard monitoring
- Browser URL extraction via AppleScript
- Floating HUD
- System-level integration

**Web Only**:
- Canvas editing and positioning
- Drag & drop interactions
- Clustering (TF-IDF/embeddings)
- Insight List view

## Performance Optimizations

### Web

1. **Lazy Loading**: Routes and components code-split
2. **Virtual Scrolling**: For long item lists
3. **Throttled Updates**: Canvas position writes limited to 10 Hz
4. **Memoization**: React.memo for expensive renders
5. **Query Caching**: TanStack Query reduces redundant fetches

### macOS

1. **Timer Optimization**: Pasteboard polling at 500ms (not 100ms)
2. **Deduplication**: SHA256 hash prevents duplicate uploads
3. **Lazy Image Loading**: Only load when needed
4. **Combine Cancellation**: Clean up subscriptions properly

### Firebase

1. **Compound Queries**: Use indexes for fast filtering
2. **Batch Writes**: Group related updates
3. **Storage Optimization**: Compress images before upload
4. **Security Rules**: Deny by default, allow specific

## Scalability Considerations

### Current Limits

- Goals: No pagination (query returns all user goals)
- Items: Loaded per goal (reasonable for typical session)
- Canvas: All elements loaded (fine for <1000 elements)

### Future Improvements

- Pagination for goals list
- Infinite scroll for items
- Canvas virtualization (only render visible elements)
- CDN for images (Firebase + Cloudflare)
- Cloud Functions for:
  - Email → userId resolution
  - Thumbnail generation
  - Advanced clustering (embeddings API)

## Security

### Authentication

- Firebase handles token management
- Tokens refresh automatically
- Secure by default

### Authorization

- Firestore rules enforce membership checks
- Storage rules mirror Firestore permissions
- No server-side custom claims (yet)

### Data Privacy

- User content only visible to goal members
- No global search or discovery
- Owner can remove members
- Deleted items removed from Firestore and Storage

## Testing Strategy

### Web

- Unit tests: Vitest
- Component tests: React Testing Library
- E2E tests: Playwright

### macOS

- Unit tests: XCTest
- UI tests: XCUITest
- Integration tests: Firebase Emulator

## Deployment

### Web

- Build: `npm run build`
- Host: Vercel, Netlify, or Firebase Hosting
- Environment variables via hosting platform

### macOS

- Archive in Xcode
- Notarize for distribution outside App Store
- Or submit to Mac App Store

### Firebase

- Rules: `firebase deploy --only firestore:rules,storage:rules`
- Indexes: Auto-created from `firestore.indexes.json`
- Functions: (if added) `firebase deploy --only functions`

## Monitoring

### Recommended Tools

- Firebase Console: Auth, Firestore, Storage usage
- Firebase Crashlytics: Crash reporting (mobile/macOS)
- Google Analytics: User behavior
- Sentry: Error tracking (web)

## Future Enhancements

1. **Cloud Functions**:
   - Email invites with userId lookup
   - Thumbnail generation
   - Webhook integrations

2. **AI Features**:
   - Embeddings-based clustering
   - Smart tagging
   - Content summarization

3. **Collaboration**:
   - Cursors on canvas
   - Comments on items
   - Activity feed

4. **Integrations**:
   - Slack, Figma, Notion webhooks
   - Export to PDF, Markdown
   - API for third-party apps

## Contributing

When adding features:
1. Update type definitions first
2. Add security rules for new collections
3. Create indexes as needed
4. Update both clients if data model changes
5. Write tests
6. Update documentation

