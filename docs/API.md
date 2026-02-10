# Diggin API Reference

Internal API documentation for services and data operations.

## Web Services

### AuthService

Authentication service for Firebase Auth with Google Sign In.

#### Methods

##### `signInWithGoogle(): Promise<User>`
Sign in with Google OAuth popup.

**Returns**: User object
**Throws**: Error if sign-in fails

##### `signOut(): Promise<void>`
Sign out current user.

##### `onAuthStateChanged(callback: (user: FirebaseUser | null) => void): () => void`
Listen to auth state changes.

**Parameters**:
- `callback`: Function called on auth state change

**Returns**: Unsubscribe function

##### `getCurrentUser(): Promise<User | null>`
Get current authenticated user data from Firestore.

**Returns**: User object or null if not authenticated

---

### GoalsService

Service for managing goals in Firestore.

#### Methods

##### `createGoal(ownerId: string, title: string, durationMin: number, memberEmails?: string[]): Promise<string>`
Create a new goal.

**Parameters**:
- `ownerId`: User ID of goal creator
- `title`: Goal title
- `durationMin`: Duration in minutes
- `memberEmails`: Optional array of member emails

**Returns**: Goal ID

##### `startGoal(goalId: string): Promise<void>`
Start a goal (sets startedAt and endsAt).

**Parameters**:
- `goalId`: ID of goal to start

##### `stopGoal(goalId: string): Promise<void>`
Stop an active goal (updates endsAt to now).

**Parameters**:
- `goalId`: ID of goal to stop

##### `getGoal(goalId: string): Promise<Goal | null>`
Get a single goal by ID.

**Parameters**:
- `goalId`: Goal ID

**Returns**: Goal object or null

##### `getUserGoals(userId: string): Promise<Goal[]>`
Get all goals for a user.

**Parameters**:
- `userId`: User ID

**Returns**: Array of Goal objects

##### `subscribeToGoal(goalId: string, callback: (goal: Goal | null) => void): () => void`
Subscribe to real-time updates for a goal.

**Parameters**:
- `goalId`: Goal ID
- `callback`: Function called on updates

**Returns**: Unsubscribe function

##### `subscribeToUserGoals(userId: string, callback: (goals: Goal[]) => void): () => void`
Subscribe to real-time updates for all user goals.

**Parameters**:
- `userId`: User ID
- `callback`: Function called on updates

**Returns**: Unsubscribe function

##### `getGoalStatus(goal: Goal): GoalStatus`
Get the current status of a goal.

**Parameters**:
- `goal`: Goal object

**Returns**: `"upcoming"`, `"active"`, or `"completed"`

---

### ItemsService

Service for managing items (captured content).

#### Methods

##### `createTextItem(goalId: string, text: string, userId: string, addedVia?: AddedVia, sourceApp?: string, sourceURL?: string): Promise<string>`
Create a text item.

**Parameters**:
- `goalId`: Parent goal ID
- `text`: Text content
- `userId`: User who added the item
- `addedVia`: "captured" or "manual" (default: "manual")
- `sourceApp`: Optional source application name
- `sourceURL`: Optional source URL

**Returns**: Item ID

##### `createImageItem(goalId: string, imageFile: File, userId: string, addedVia?: AddedVia, sourceApp?: string, sourceURL?: string): Promise<string>`
Create an image item.

**Parameters**:
- `goalId`: Parent goal ID
- `imageFile`: Image file to upload
- `userId`: User who added the item
- `addedVia`: "captured" or "manual" (default: "manual")
- `sourceApp`: Optional source application name
- `sourceURL`: Optional source URL

**Returns**: Item ID

##### `getItems(goalId: string): Promise<Item[]>`
Get all items for a goal.

**Parameters**:
- `goalId`: Goal ID

**Returns**: Array of Item objects

##### `subscribeToItems(goalId: string, callback: (items: Item[]) => void): () => void`
Subscribe to real-time updates for goal items.

**Parameters**:
- `goalId`: Goal ID
- `callback`: Function called on updates

**Returns**: Unsubscribe function

##### `deleteItem(goalId: string, itemId: string): Promise<void>`
Delete an item.

**Parameters**:
- `goalId`: Parent goal ID
- `itemId`: Item ID to delete

##### `getImageUrl(imagePath: string): Promise<string>`
Get download URL for an image in Storage.

**Parameters**:
- `imagePath`: Firebase Storage path

**Returns**: Download URL

---

### CanvasService

Service for managing canvas elements.

#### Methods

##### `createElement(goalId: string, itemId: string | null, kind: CanvasElementKind, x: number, y: number, width: number, height: number): Promise<string>`
Create a new canvas element.

**Parameters**:
- `goalId`: Parent goal ID
- `itemId`: Reference to item (null for shapes)
- `kind`: "item", "shape", or "text"
- `x`, `y`: Position
- `width`, `height`: Dimensions

**Returns**: Element ID

##### `updateElementPosition(goalId: string, elementId: string, x: number, y: number): Promise<void>`
Update element position.

**Parameters**:
- `goalId`: Parent goal ID
- `elementId`: Element ID
- `x`, `y`: New position

##### `updateElementSize(goalId: string, elementId: string, width: number, height: number): Promise<void>`
Update element size.

**Parameters**:
- `goalId`: Parent goal ID
- `elementId`: Element ID
- `width`, `height`: New dimensions

##### `deleteElement(goalId: string, elementId: string): Promise<void>`
Delete a canvas element.

**Parameters**:
- `goalId`: Parent goal ID
- `elementId`: Element ID

##### `getElements(goalId: string): Promise<CanvasElement[]>`
Get all canvas elements for a goal.

**Parameters**:
- `goalId`: Goal ID

**Returns**: Array of CanvasElement objects

##### `subscribeToElements(goalId: string, callback: (elements: CanvasElement[]) => void): () => void`
Subscribe to real-time updates for canvas elements.

**Parameters**:
- `goalId`: Goal ID
- `callback`: Function called on updates

**Returns**: Unsubscribe function

##### `batchUpdateElements(goalId: string, updates: Array<{elementId: string, changes: Partial<CanvasElement>}>): Promise<void>`
Batch update multiple elements.

**Parameters**:
- `goalId`: Parent goal ID
- `updates`: Array of element updates

---

## macOS Services

### AuthService (Swift)

```swift
class AuthService: ObservableObject {
    @Published var currentUser: FirebaseAuth.User?
    
    func signInWithGoogle() async throws
    func signOut() throws
}
```

### FirestoreService (Swift)

```swift
class FirestoreService: ObservableObject {
    func createGoal(title: String, ownerId: String, durationMin: Int, memberEmails: [String]) async throws -> String
    func startGoal(goalId: String, durationMin: Int) async throws
    func stopGoal(goalId: String) async throws
    func getUserGoals(userId: String) -> AnyPublisher<[Goal], Error>
    func observeGoal(goalId: String) -> AnyPublisher<Goal?, Error>
    
    func createTextItem(goalId: String, text: String, userId: String, sourceApp: String?, sourceURL: String?) async throws -> String
    func createImageItem(goalId: String, imageData: Data, userId: String, sourceApp: String?, sourceURL: String?) async throws -> String
}
```

### PasteboardService (Swift)

```swift
class PasteboardService: ObservableObject {
    @Published var captureEnabled: Bool
    @Published var lastCapturedType: ItemType?
    
    func startCapturing(goalId: String, userId: String)
    func stopCapturing()
}
```

**Pasteboard Monitoring**:
- Polls every 500ms when capturing enabled
- Detects text and image content
- Extracts source app via `NSWorkspace`
- Extracts browser URL via AppleScript
- Deduplicates using SHA256 hash
- Auto-uploads to Firebase

---

## Data Types

### User

```typescript
{
  id: string
  displayName: string
  email: string
  photoURL: string | null
  createdAt: Timestamp
}
```

### Goal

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

**Status Types**: `"upcoming" | "active" | "completed"`

### Item

```typescript
{
  id: string
  goalId: string
  type: "text" | "image"
  text: string | null
  imagePath: string | null
  thumbPath: string | null
  sourceApp: string | null
  sourceURL: string | null
  addedBy: string
  addedVia: "captured" | "manual"
  createdAt: Timestamp
}
```

### CanvasElement

```typescript
{
  id: string
  goalId: string
  itemId: string | null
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

---

## Firestore Collections

### `/users/{userId}`
User profile documents.

**Permissions**: User can read/write their own document.

### `/goals/{goalId}`
Goal documents.

**Permissions**: Read/write for members and owner.

### `/goals/{goalId}/items/{itemId}`
Item subcollection under goals.

**Permissions**: Read/write for goal members.

### `/goals/{goalId}/canvas/{elementId}`
Canvas element subcollection under goals.

**Permissions**: Read/write for goal members.

---

## Storage Paths

### `/images/{goalId}/{itemId}.png`
Full-resolution images.

**Access**: Goal members only.

### `/thumbs/{goalId}/{itemId}.jpg`
Thumbnail images.

**Access**: Goal members only.

---

## Real-time Subscriptions

All list queries and single document queries support real-time subscriptions:

**Web (TypeScript)**:
```typescript
const unsubscribe = service.subscribeToItems(goalId, (items) => {
  // Called on every update
  console.log('Items updated:', items)
})

// Later...
unsubscribe()
```

**macOS (Swift)**:
```swift
service.getUserGoals(userId: userId)
    .sink(receiveCompletion: { completion in
        // Handle completion
    }, receiveValue: { goals in
        // Called on every update
        self.goals = goals
    })
    .store(in: &cancellables)
```

---

## Error Handling

### Web

Services throw errors that should be caught:

```typescript
try {
  await goalsService.createGoal(...)
} catch (error) {
  console.error('Failed to create goal:', error)
  // Show toast notification
}
```

### macOS

Services use Swift's `async throws` pattern:

```swift
do {
  try await firestoreService.startGoal(goalId: id, durationMin: 60)
} catch {
  print("Failed to start goal: \(error.localizedDescription)")
  // Update UI with error
}
```

---

## Rate Limits & Best Practices

1. **Canvas position updates**: Throttle to 10 Hz (100ms intervals)
2. **Firestore reads**: Use subscriptions for real-time data
3. **Firestore writes**: Batch related updates when possible
4. **Storage uploads**: Compress images before upload
5. **Pasteboard polling**: 500ms interval (balance responsiveness and CPU)

---

## Future API Extensions

Planned additions:

- **Comments API**: Add comments to items
- **Tags API**: Tag and filter items
- **Search API**: Full-text search across items
- **Export API**: Export goals to PDF, Markdown
- **Webhooks**: Integrate with external services

