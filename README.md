# ECIPTV Admin Panel

This is a Next.js application designed as a comprehensive admin panel for managing an IPTV service. It uses Firebase Firestore as its backend for data storage and authentication, and leverages Genkit for AI-powered features.

## Application Layout

The application is structured around a main sidebar for navigation and a central content area where each page is displayed.

*   **Root Layout (`src/app/layout.tsx`)**: This is the main entry point that defines the overall page structure. It includes the main sidebar, the top header, and wraps all pages with necessary context providers for Firebase authentication and UI state.
*   **Main Sidebar (`src/components/app-sidebar.tsx`)**: The primary navigation element on the left side of the screen. It contains links to all major sections of the application:
    *   Dashboard
    *   Playlists
    *   Content
    *   Groups
    *   Packages
    *   Users
    *   AI Magic
*   **Header (`src/components/header.tsx`)**: The top bar that displays the title of the current page and provides access to user account actions.
*   **Global Styles (`src/app/globals.css`)**: This file defines the application's color palette, typography, and other base styles using Tailwind CSS.

## Core App Functions (by page)

1.  **Dashboard (`/`)**:
    *   **File**: `src/app/page.tsx`
    *   **Purpose**: Serves as the main landing page, providing a high-level overview of the system's status.
    *   **Functions**: Displays key statistics like Total Users, Active Streams, total content Packages, and any Playlist Import Issues by fetching data from various Firestore collections.

2.  **Playlists (`/playlists`)**:
    *   **File**: `src/app/playlists/page.tsx`
    *   **Purpose**: To manage the sources of your content (M3U or Xtream playlists).
    *   **Functions**:
        *   Import new playlists from a URL or Xtream credentials.
        *   View the status of each playlist (success, failed, pending).
        *   Re-import playlists to refresh their content, which overwrites the existing data for that source.
        *   Delete playlists and all their associated content.
        *   Clear all playlist and content data from the entire database for a fresh start.

3.  **Content (`/content`)**:
    *   **File**: `src/app/content/page.tsx`
    *   **Purpose**: To organize the channels, movies, and shows imported from your playlists.
    *   **Functions**:
        *   Displays all content from a selected playlist, separated into TV, Movies, and Shows.
        *   Allows you to select multiple content items and assign them to a custom group.
        *   You can create new custom groups directly from this page when assigning content.

4.  **Groups (`/groups`)**:
    *   **File**: `src/app/groups/page.tsx`
    *   **Purpose**: To manage the custom, age-rated groups you create.
    *   **Functions**:
        *   Displays all the custom groups you have created.
        *   Allows you to change the `Age Rating` for any group.

5.  **Packages (`/packages`)**:
    *   **File**: `src/app/packages/page.tsx`
    *   **Purpose**: To bundle different groups into packages that can be assigned to users.
    *   **Functions**:
        *   Displays all created packages.
        *   Shows which custom groups are included in each package.
        *   Allows you to enable or disable a package.

6.  **Users (`/users`)**:
    *   **File**: `src/app/users/page.tsx`
    *   **Purpose**: To manage user accounts.
    *   **Functions**:
        *   Displays a list of all users.
        *   Shows each user's status, assigned packages, and last seen date.
        *   Provides an action menu for each user to perform tasks like editing, blocking, or deleting.

7.  **AI Magic (`/recommendations`)**:
    *   **File**: `src/app/recommendations/page.tsx`
    *   **Purpose**: To leverage generative AI for creating personalized content recommendations.
    *   **Functions**:
        *   Select a user and provide optional text preferences.
        *   Generates a list of recommended content with justifications, based on the user's assigned packages and the entire content catalog.
