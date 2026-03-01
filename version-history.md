# Version History

## v0.4.0 — 2026-03-01

### Added
- Tags management moved into Settings (same inline-editing UX as Sources)
- All Settings sections are now collapsible (Appearance, Sources, Tags, Currencies)
- PocketBase Connection section now displays the configured URL
- New dedicated About page with version history and release dates

## v0.3.0 — 2026-02-24

### Added
- Drag-and-drop reordering of lessons and modules
- Login required / authentication support
- Wishlist and Other Courses pages (Library section in navbar)
- Additional course description details

## v0.2.0 — 2026-02-22

### Added
- Wishlist for tracking future courses to purchase
- Course preview and modification before adding (folder browser UI)
- Readable URLs using slugs generated from file and folder names
- Possibility to edit course title and tags

### Fixed
- Resuming lesson progress
- Note saving (debouncing issue)
- PocketBase URL configuration for deployment

## v0.1.2 — 2026-02-05

### Added
- Docker deployment support with docker-compose
- PocketBase custom image with baked-in migrations

## v0.1.0 — 2026-01-30

### Added
- Initial application generated with Claude Code
- Basic course scanning from local folders
- Video playback with progress tracking
- Markdown notes per lesson
- Bookmarks with timestamps
- Tag-based organisation
- Dark mode support
- PocketBase backend with SQLite
