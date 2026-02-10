# Diggin

A goal-based content collection and organization platform with macOS capture app and web canvas interface.

## Project Structure

```
diggin/
├── web/                    # React web application
├── macos/                  # Swift macOS application
├── firebase/               # Firebase configuration and rules
└── docs/                   # Documentation
```

## Tech Stack

### Web App
- **Framework**: React 18 + TypeScript + Vite
- **UI**: shadcn/ui components
- **State**: Zustand (client), TanStack Query (server)
- **Canvas**: Konva + dnd-kit
- **Backend**: Firebase (Auth, Firestore, Storage)

### macOS App
- **Language**: Swift 5.9+
- **UI**: SwiftUI
- **Architecture**: MVVM + Combine
- **Backend**: Firebase for Apple platforms

## Getting Started

### Web App

```bash
cd web
npm install
npm run dev
```

### macOS App

1. Open `macos/Diggin.xcodeproj` in Xcode
2. Configure Firebase with your `GoogleService-Info.plist`
3. Build and run

## Firebase Setup

1. Create a Firebase project at https://console.firebase.google.com
2. Enable Google Authentication
3. Create Firestore database
4. Create Storage bucket
5. Download configuration files:
   - `google-services.json` for web (rename to match web config)
   - `GoogleService-Info.plist` for macOS
6. Deploy security rules: `firebase deploy --only firestore:rules,storage:rules`

## Core Concepts

- **Goal**: Top-level object with title, duration, members, and captured items
- **Item**: Content captured from pasteboard (text/image) with metadata
- **Canvas**: Web-based workspace for arranging and organizing items
- **Clustering**: AI-powered grouping of items based on similarity

## Development

- Web runs on `http://localhost:5173`
- macOS app requires macOS 13.0+ (Ventura)
- Both clients share Firebase backend

## License

Proprietary

