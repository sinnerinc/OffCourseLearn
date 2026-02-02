# OffCourseLearn - Code Structure Documentation

This document provides a brief description of each file in the `src/` folder.

## App Directory (Next.js Routes)

### Main Pages
- `src/app/page.tsx`: Displays the dashboard with course statistics, in-progress courses, and recent courses
- `src/app/layout.tsx`: Defines the root layout with navbar, theme providers, and global metadata
- `src/app/error.tsx`: Displays error page when any error occurs
- `src/app/loading.tsx`: Shows a loading spinner while pages are loading
- `src/app/not-found.tsx`: Displays 404 page when a route is not found

### Course Pages
- `src/app/courses/page.tsx`: Shows all courses with filtering and search capabilities
- `src/app/courses/[courseId]/page.tsx`: Displays detailed course information with modules, lessons, and progress
- `src/app/courses/[courseId]/lessons/[lessonId]/page.tsx`: Shows lesson video player with notes, bookmarks, and navigation

### Other Pages
- `src/app/settings/page.tsx`: Displays application settings including theme selection and PocketBase connection status
- `src/app/tags/page.tsx`: Manages course tags with create, edit, and delete functionality

### API Routes
- `src/app/api/courses/scan/route.ts`: Scans a local folder to import course structure with modules and lessons
- `src/app/api/video/[lessonId]/route.ts`: Streams video files with support for range requests and seeking

## Components

### Feature Components
- `src/components/add-course-dialog.tsx`: Dialog component for scanning and adding new courses from local folders
- `src/components/bookmark-list.tsx`: Displays and manages video bookmarks with timestamps
- `src/components/course-card.tsx`: Card component showing course information, progress, and tags
- `src/components/course-filters.tsx`: Filter controls for courses by status, tags, and search query
- `src/components/lesson-list.tsx`: Accordion-style list of modules and lessons with completion status
- `src/components/markdown-editor.tsx`: Markdown editor with live preview and formatting toolbar for notes
- `src/components/navbar.tsx`: Main navigation bar with links to dashboard, courses, tags, and settings
- `src/components/progress-bar.tsx`: Visual progress indicator showing lesson completion percentage
- `src/components/providers.tsx`: Wraps app with React Query and theme providers
- `src/components/theme-toggle.tsx`: Toggle button for switching between light, dark, and system themes
- `src/components/video-player.tsx`: Custom video player with controls, keyboard shortcuts, and progress tracking

### UI Components (shadcn/ui)
- `src/components/ui/accordion.tsx`: Expandable/collapsible content sections
- `src/components/ui/badge.tsx`: Small label component for status indicators and tags
- `src/components/ui/button.tsx`: Customizable button component with variants
- `src/components/ui/card.tsx`: Container component for grouping related content
- `src/components/ui/checkbox.tsx`: Checkbox input component
- `src/components/ui/dialog.tsx`: Modal dialog overlay component
- `src/components/ui/dropdown-menu.tsx`: Dropdown menu with trigger and items
- `src/components/ui/input.tsx`: Text input field component
- `src/components/ui/label.tsx`: Label component for form fields
- `src/components/ui/popover.tsx`: Floating popover content component
- `src/components/ui/progress.tsx`: Progress bar component
- `src/components/ui/scroll-area.tsx`: Scrollable container with custom scrollbars
- `src/components/ui/select.tsx`: Dropdown select input component
- `src/components/ui/separator.tsx`: Visual divider line component
- `src/components/ui/skeleton.tsx`: Loading placeholder with shimmer effect
- `src/components/ui/slider.tsx`: Range slider input component
- `src/components/ui/tabs.tsx`: Tabbed interface component
- `src/components/ui/textarea.tsx`: Multi-line text input component
- `src/components/ui/toast.tsx`: Toast notification component
- `src/components/ui/toaster.tsx`: Container for displaying toast notifications
- `src/components/ui/tooltip.tsx`: Tooltip overlay component
- `src/components/ui/use-toast.ts`: Hook for managing toast notifications

## Library Files

### Hooks
- `src/lib/hooks/index.ts`: Re-exports all custom hooks for centralized imports
- `src/lib/hooks/use-courses.ts`: React Query hooks for managing courses, tags, and course statistics
- `src/lib/hooks/use-lesson.ts`: React Query hooks for fetching lesson details and navigation
- `src/lib/hooks/use-notes.ts`: React Query hooks for managing lesson notes and bookmarks
- `src/lib/hooks/use-progress.ts`: React Query hooks for tracking lesson and course progress

### Utilities
- `src/lib/pocketbase.ts`: PocketBase client configuration with singleton pattern and collection definitions
- `src/lib/utils.ts`: Utility functions for formatting, file handling, and general helpers

### Types
- `src/types/index.ts`: TypeScript type definitions for courses, lessons, modules, progress, notes, and bookmarks
