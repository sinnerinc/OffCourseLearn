# CHANGELOG

## v0.11.0 — unreleased

### Added
- Multiple users with two roles: **user** and **admin**
  - Admins add users, reset their passwords, delete them and (un)make them admins (Administration → Users)
  - Only admins can add, edit, re-scan or delete courses; courses are shared with everyone
  - Users can create tags and sources (shared with everyone); only admins can edit or delete them
- Per-user data: course status, progress, notes, bookmarks, activity, wishlist and other courses
- Profile menu (replaces Sign out button): My activity, Account, Profile, Administration (admins only), About, Sign out
- Colour themes, chosen separately for light mode (Clean white, Latte) and dark mode (Clean black, Frappé, Macchiato, Mocha) in Profile → Appearance; the colours are from [Catppuccin](https://catppuccin.com)
- Account page: display name, email, password, profile picture (upload or import from Gravatar)
- Profile settings (Appearance, Playback, Activity tracker) are now saved per user instead of per browser
- Single sign-on with any OpenID Connect provider (Pocket ID, Authentik, Keycloak, …), configured via `OIDC_*` environment variables
  - Existing users are matched by email; optional automatic sign-up (`OIDC_ALLOW_SIGNUP`)
  - Optional OIDC-only mode (`OIDC_DISABLE_PASSWORD`)
- Development: `npm run seed` creates local test accounts, and `npm run dev` prints their credentials

### Changed
- New app icon, used as the logo, browser tab icon and home screen icon
- About page no longer shows the tech stack and version history
- Settings split into Administration (admins only: Users, Sources, Tags, Currencies, Developer, PocketBase connection) and Profile
- Existing data is assigned to the first user, who becomes admin
- PocketBase access rules locked down; custom PocketBase hooks (`pocketbase/pb_hooks/`) are now required

## v0.10.0 — 2026-09-04

### Added
- Activity tracker feature (preview)

### Fixed
- Fixed/improved handling tags and sources (couldn't scroll, create new with enter)



## v0.9.0 — 2026-08-07

### Added
- Course details page now show course progress, including any notes and bookmarks
- Bookmarks now have a place for notes
- Pop-out notes window, useful when watching full screen on other monitor
- Show total length of particular modules in Course View

### Fixed
- Frequent logings required, despite remember me being checked
- Leaking keyboard commands to player despite pop-up open
np

## v0.8.0 — 2026-07-23

### Added
- Possibility to re-scan the course (to add/remove lessons in the folder, update length if video changed)
- Show total length of particular modules in Course View

### Fixed
- Visual differences in grid view in different sections of the app


## v0.7.0 — 2026-04-03

### Added
- Improved player capabilities: play/pause on click, adjusting forward/backward time in settings, double click causes forward/backward, possibility to add bookmark when in full screen (and pause video)
- Possibility to archive old courses
- Possibility to rename lesson in Lesson Details

### Fixed
- Grid view in course displays 0 modules 0 lessons


## v0.6.0 — 2026-03-28

### Added
- Disable auto-starting course on watching lesson + notification (so that you can just "preview" the course)
- Possibility to move courses from wishlist to other courses (e.g. in case you finally buy one)

### Fixed
- Status of the lesson not displayed on lessons list
- Only saving one tag when adding multiple on edit course page


## v0.5.1 — 2026-03-13

### Fixed
- "Start course" button active even though course is in progress already
- "Start course" does not mark the course as "in progress"
- Additional notes on mkv files due to issues with playing them on iPads

## v0.5.0 — 2026-03-13

### Added
- Option to auto-playing next lesson
- Lesson marked as watched when reaching (80%) end of the video
- Added more logging and option to set log-level in settings

### Fixed
- No redirection after login
- Issues connecting to db through reverse proxy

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
