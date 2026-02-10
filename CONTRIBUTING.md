# Contributing to Diggin

Thank you for your interest in contributing to Diggin! This document provides guidelines and instructions for contributing.

## Development Setup

See [docs/SETUP.md](docs/SETUP.md) for detailed setup instructions.

Quick start:

```bash
# Web app
cd web
npm install
npm run dev

# macOS app
cd macos
open Diggin.xcodeproj
```

## Project Structure

```
diggin/
├── web/              # React web application
├── macos/            # Swift macOS application
├── firebase/         # Firebase configuration
└── docs/             # Documentation
```

## Code Style

### Web (TypeScript/React)

- Use TypeScript for all new code
- Follow React best practices
- Use functional components with hooks
- Prefer composition over prop drilling
- Extract reusable logic into custom hooks

**Formatting**: Use ESLint + Prettier (configured in project)

```bash
npm run lint
npm run type-check
```

### macOS (Swift)

- Follow Swift API Design Guidelines
- Use SwiftUI for all UI code
- Follow MVVM pattern strictly
- Use `async/await` for async operations
- Combine for reactive streams

**Formatting**: Use SwiftFormat or Xcode's built-in formatting

## Naming Conventions

### Web

- Components: `PascalCase` (e.g., `GoalCard.tsx`)
- Hooks: `camelCase` with `use` prefix (e.g., `useGoals.ts`)
- Services: `camelCase` with `.service.ts` suffix (e.g., `goals.service.ts`)
- Types: `PascalCase` (e.g., `type Goal = { ... }`)

### macOS

- Models: `PascalCase` (e.g., `Goal.swift`)
- Views: `PascalCase` with `View` suffix (e.g., `HomeView.swift`)
- ViewModels: `PascalCase` with `ViewModel` suffix (e.g., `AuthViewModel.swift`)
- Services: `PascalCase` with `Service` suffix (e.g., `AuthService.swift`)

## Git Workflow

1. **Fork** the repository
2. **Create a branch** from `main`:
   ```bash
   git checkout -b feature/your-feature-name
   ```
3. **Make your changes**
4. **Commit** with descriptive messages:
   ```bash
   git commit -m "Add: new feature description"
   ```
5. **Push** to your fork:
   ```bash
   git push origin feature/your-feature-name
   ```
6. **Open a Pull Request**

## Commit Message Format

Use conventional commits:

- `Add: ` - New feature
- `Fix: ` - Bug fix
- `Update: ` - Update existing feature
- `Refactor: ` - Code refactoring
- `Docs: ` - Documentation changes
- `Test: ` - Test additions/changes
- `Chore: ` - Maintenance tasks

Examples:
```
Add: clustering dialog with preview
Fix: canvas element drag performance
Update: Firebase security rules for items
Refactor: auth service to use async/await
Docs: add API reference for services
```

## Testing

### Web

Run tests before committing:

```bash
npm run test
npm run type-check
npm run lint
```

Add tests for:
- New services/utilities
- Complex components
- Business logic

### macOS

Run tests in Xcode:
- Product → Test (⌘U)

Add tests for:
- Service methods
- ViewModels
- Utility functions

## Pull Request Process

1. **Update documentation** if you change APIs
2. **Add tests** for new functionality
3. **Ensure all tests pass**
4. **Update CHANGELOG.md** (if applicable)
5. **Request review** from maintainers

### PR Checklist

- [ ] Code follows project style guidelines
- [ ] Tests added/updated
- [ ] Documentation updated
- [ ] No linter errors
- [ ] Type checks pass
- [ ] Commits follow convention
- [ ] PR description explains changes

## Feature Requests

Open an issue with:
- Clear description of the feature
- Use case and benefits
- Proposed implementation (optional)

## Bug Reports

Open an issue with:
- Steps to reproduce
- Expected behavior
- Actual behavior
- Screenshots (if applicable)
- Environment (OS, browser, versions)

## Code Review

All submissions require review. Reviewers will check for:

- Code quality and style
- Test coverage
- Documentation completeness
- Performance implications
- Security considerations

## Areas for Contribution

### High Priority

- [ ] Enhanced clustering algorithms
- [ ] Thumbnail generation for images
- [ ] Export to PDF/Markdown
- [ ] Keyboard shortcuts for canvas
- [ ] Mobile responsiveness (web)

### Medium Priority

- [ ] Comments on items
- [ ] Tagging system
- [ ] Search functionality
- [ ] Activity feed
- [ ] User settings page

### Low Priority / Good First Issues

- [ ] Additional UI themes
- [ ] More keyboard shortcuts
- [ ] Accessibility improvements
- [ ] Performance optimizations
- [ ] Documentation improvements

## Questions?

- Open a discussion in GitHub Discussions
- Check existing issues
- Review documentation in `/docs`

## License

By contributing, you agree that your contributions will be licensed under the same license as the project.

## Code of Conduct

Be respectful, constructive, and professional in all interactions.

## Recognition

Contributors will be recognized in:
- README.md contributors section
- Release notes
- Project website (when available)

Thank you for contributing to Diggin! 🎉

