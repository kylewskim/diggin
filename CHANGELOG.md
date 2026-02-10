# Changelog

All notable changes to the Diggin project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Initial project structure
- Web app with React + TypeScript + Vite
- macOS app with Swift + SwiftUI
- Firebase backend (Auth, Firestore, Storage)
- Google Sign In authentication
- Goal creation and management
- Real-time data synchronization
- Pasteboard capture on macOS with metadata extraction
- Floating HUD for active goals
- Canvas-based content organization
- Split view with Insight List
- Clustering functionality (UI only, placeholder implementation)
- Comprehensive documentation

### Web App Features
- shadcn/ui component library
- Zustand for client state management
- TanStack Query for server state
- Konva canvas with drag & drop
- Protected routes
- Real-time Firestore subscriptions
- Manual item addition
- Goal status indicators

### macOS App Features
- MVVM architecture
- Pasteboard monitoring (500ms polling)
- Source app detection via NSWorkspace
- Browser URL extraction via AppleScript
- Content deduplication via SHA256 hashing
- Floating HUD with countdown timer
- Capture feedback indicators
- Goal start/stop controls

### Firebase Configuration
- Firestore security rules
- Storage security rules
- Composite indexes for queries
- Membership-based access control

### Documentation
- Setup guide
- Architecture documentation
- API reference
- Contributing guidelines
- README files for all major components

## [1.0.0] - TBD

Initial release (pending)

---

## Version History

### Web App
- v1.0.0 - Initial release

### macOS App
- v1.0.0 - Initial release

### Firebase Rules
- v1.0.0 - Initial security rules

---

## Migration Notes

### Breaking Changes

None yet (pre-release)

### Deprecations

None yet (pre-release)

---

## Known Issues

- Clustering is placeholder implementation (needs ML integration)
- Thumbnail generation not yet implemented (uses full image)
- Email-to-userId resolution not implemented (manual workaround needed)
- Canvas virtualization not implemented (performance may degrade with >1000 elements)
- Mobile web experience not optimized

---

## Planned for Next Release

- [ ] Real clustering with embeddings/TF-IDF
- [ ] Thumbnail generation via Cloud Functions
- [ ] Email invite system with Cloud Functions
- [ ] Canvas performance optimizations
- [ ] Mobile-responsive web design
- [ ] Enhanced error handling and recovery
- [ ] Analytics integration
- [ ] Crash reporting

---

## Security Updates

No security issues reported yet.

---

## Performance Improvements

- Canvas position updates throttled to 10 Hz
- Pasteboard polling optimized to 500ms
- Real-time subscriptions with automatic cleanup
- Lazy loading for routes and components

---

## Notes

This is an initial release with core functionality. Many features are marked as TODO in the codebase for future enhancement. See `CONTRIBUTING.md` for areas to contribute.

