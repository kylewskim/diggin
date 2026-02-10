# Diggin Setup Guide

Complete guide to setting up the Diggin project from scratch.

## Prerequisites

### Required Software

1. **Node.js** (v18 or later) - for web app
2. **Xcode** (v15 or later) - for macOS app
3. **Firebase CLI** - for deploying rules
   ```bash
   npm install -g firebase-tools
   ```

### Firebase Project

1. Create a Firebase project at https://console.firebase.google.com
2. Enable Google Authentication
3. Create a Firestore database (start in production mode)
4. Create a Cloud Storage bucket
5. Add a web app and download config
6. Add an Apple/macOS app and download `GoogleService-Info.plist`

## Web App Setup

### 1. Install Dependencies

```bash
cd web
npm install
```

### 2. Configure Firebase

Create `web/.env` (copy from `.env.example`):

```env
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

### 3. Run Development Server

```bash
npm run dev
```

App will be available at http://localhost:5173

### 4. Build for Production

```bash
npm run build
```

Build output will be in `web/dist/`

## macOS App Setup

### 1. Add Firebase Configuration

Copy `GoogleService-Info.plist` from Firebase Console to:
```
macos/Diggin/GoogleService-Info.plist
```

### 2. Open in Xcode

```bash
cd macos
open Diggin.xcodeproj
```

Or if using Swift Package Manager:
```bash
open Package.swift
```

### 3. Configure Code Signing

1. Select the Diggin target
2. Go to "Signing & Capabilities"
3. Select your development team
4. Update bundle identifier if needed

### 4. Update OAuth Client ID

In Firebase Console:
1. Go to Authentication → Sign-in method
2. Configure Google provider
3. Add your macOS bundle ID
4. Download updated `GoogleService-Info.plist`

### 5. Build and Run

Press ⌘R in Xcode or select Product → Run

## Firebase Configuration

### 1. Deploy Security Rules

```bash
cd firebase
firebase login
firebase init  # Select your project
firebase deploy --only firestore:rules,storage:rules
```

### 2. Create Indexes

The required indexes are defined in `firebase/firestore.indexes.json`. Deploy them:

```bash
firebase deploy --only firestore:indexes
```

Or create manually in Firebase Console:
- Collection: `goals`, Fields: `members` (array-contains), `createdAt` (desc)
- Collection: `items`, Fields: `goalId` (asc), `createdAt` (desc)
- Collection: `canvas`, Fields: `goalId` (asc), `zIndex` (asc)

### 3. Configure Storage CORS

Create `cors.json`:
```json
[
  {
    "origin": ["http://localhost:5173"],
    "method": ["GET"],
    "maxAgeSeconds": 3600
  }
]
```

Apply CORS configuration:
```bash
gsutil cors set cors.json gs://your-bucket-name.appspot.com
```

## Testing

### Web App

1. Sign in with Google account
2. Create a new goal
3. Open goal canvas
4. Add items manually
5. Test split view and canvas interactions

### macOS App

1. Sign in with Google account
2. Create a new goal
3. Start the goal
4. Copy some text or image
5. Verify items appear in Firebase
6. Check floating HUD functionality

### Integration

1. Create a goal in macOS app
2. Start capturing content
3. Open same goal in web app
4. Verify real-time sync

## Common Issues

### Web App Won't Build

- Clear `node_modules` and reinstall: `rm -rf node_modules && npm install`
- Check Node.js version: `node --version`

### macOS App Build Fails

- Clean build folder: ⇧⌘K in Xcode
- Update Swift packages: File → Packages → Update to Latest Package Versions
- Check deployment target is macOS 13.0+

### Firebase Connection Issues

- Verify Firebase configuration files are correct
- Check project ID matches in all config files
- Ensure billing is enabled (required for some features)

### Google Sign In Not Working

- Verify OAuth client IDs are configured in Firebase
- Check bundle IDs match in Firebase and Xcode
- Ensure redirect URIs are whitelisted

## Development Workflow

1. **Start web dev server**: `cd web && npm run dev`
2. **Open macOS app in Xcode**: `cd macos && open Diggin.xcodeproj`
3. **Monitor Firebase Console**: Check Firestore, Storage, and Authentication tabs
4. **Test real-time sync**: Make changes in one client, verify in the other

## Production Deployment

### Web App

Deploy to your preferred hosting (Vercel, Netlify, Firebase Hosting):

```bash
cd web
npm run build

# Firebase Hosting example
firebase deploy --only hosting
```

### macOS App

1. Archive the app: Product → Archive
2. Distribute via Mac App Store or notarize for direct distribution
3. Follow Apple's distribution guidelines

## Next Steps

- Customize UI themes
- Add additional authentication providers
- Implement Cloud Functions for advanced features
- Set up CI/CD pipelines
- Add analytics and monitoring

## Support

For issues and questions, refer to:
- Firebase documentation: https://firebase.google.com/docs
- React documentation: https://react.dev
- SwiftUI documentation: https://developer.apple.com/swiftui/

