# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Diggin is a dual-client content collection platform with a macOS capture app and web canvas interface. Both clients share a Firebase backend (Auth, Firestore, Storage).

## Development Commands

### Web App
```bash
cd web
npm install          # Install dependencies
npm run dev          # Start dev server (localhost:5173)
npm run build        # Build for production (tsc && vite build)
npm run lint         # Run ESLint
npm run type-check   # TypeScript check without emit
```

### macOS App
Open `macos/Diggin/Diggin.xcodeproj` in Xcode. Requires macOS 13.0+ and `GoogleService-Info.plist` in the bundle.

### Firebase
```bash
firebase deploy --only firestore:rules,storage:rules   # Deploy security rules
```

## Architecture

### Data Flow
```
macOS App (capture) → Firebase → Web App (organize)
```

The macOS app captures pasteboard content and uploads to Firebase. The web app provides a canvas for organizing captured items.

### Core Data Model
- **Goal**: Top-level container with title, duration, members
- **Item**: Captured content (text/image) stored in `/goals/{goalId}/items/{itemId}`
- **CanvasElement**: Positioned items on canvas stored in `/goals/{goalId}/canvas/{elementId}`

### Web App (`web/src/`)
- **State**: Zustand for client state (`stores/`), TanStack Query + Firestore real-time for server state
- **Canvas**: Konva with position updates throttled to 10 Hz
- **Services**: Firebase operations in `services/` classes (e.g., `GoalsService`, `ItemsService`)
- **Types**: Zod schemas in `types/index.ts` define all data models
- **UI**: shadcn/ui components in `components/ui/`
- **Path alias**: `@/` maps to `src/`

### macOS App (`macos/Diggin/Diggin/`)
- **Pattern**: MVVM with Combine and async/await
- **ViewModels**: `AuthViewModel`, `GoalViewModel` as `ObservableObject`
- **Services**: `AuthService`, `FirestoreService`, `PasteboardService`
- **Pasteboard**: Polls every 500ms, deduplicates via SHA256, extracts browser URLs via AppleScript

## Key Conventions

- Types are validated with Zod schemas and inferred (`z.infer<typeof schema>`)
- All Firestore queries use `onSnapshot` for real-time sync
- Security rules enforce membership-based access (users must be in `members` array)
- Firebase is configured at app startup before any ViewModels (macOS uses module-level initialization)

## Firebase Collections

```
/users/{userId}
/goals/{goalId}
/goals/{goalId}/items/{itemId}
/goals/{goalId}/canvas/{elementId}
```

Storage paths: `/images/{goalId}/{itemId}.png`, `/thumbs/{goalId}/{itemId}.jpg`

## When Modifying Data Models

1. Update Zod schema in `web/src/types/index.ts`
2. Update Swift `Codable` struct in `macos/Diggin/Diggin/Models/`
3. Update Firestore security rules in `firebase/firestore.rules`
4. Create indexes if new compound queries are needed
