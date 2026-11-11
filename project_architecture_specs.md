# Project Documentation: "Echo" Social Platform

## 1. Project Overview & Vision
"Echo" is a high-performance, real-time social platform focused on a minimalist, developer-centric, dark-mode aesthetic.

---

## 2. Core Tech Stack
* **Framework**: Next.js (App Router, TypeScript)
* **Styling**: Tailwind CSS (Strict "Sharp UI" Design Rules)
* **Backend / Database**: Supabase (PostgreSQL, Supabase Auth, Supabase Realtime)
* **Icons & UI Utilities**: Lucide React / Class Variance Authority

---

## 3. Design System: Strict "Sharp UI" Protocol
All components in the project MUST strictly follow the **Sharp UI Rules**:
1. **Zero Border Radius**: EVERY component must use `rounded-none`. No rounded corners on buttons, inputs, modals, avatars, cards, or popovers.
2. **Color Palette**:
   * Background: Deep dark background (e.g., `bg-neutral-950` or `#0a0a0a`).
   * Card Backgrounds: Subtly elevated dark containers (e.g., `bg-neutral-900/50`).
   * Borders: Subtle sharp dividers (`border border-neutral-800`).
   * Accent / Text: High contrast white/slate text (`text-neutral-100`, `text-neutral-400`).

---

## 4. Database Schema & Architecture Overview
* `profiles`: `id` (FK to `auth.users`), `username`, `display_name`, `avatar_url`, `created_at`.
* `posts`: `id`, `author_id` (FK to `profiles.id`), `content`, `created_at`, `likes_count`, `comments_count`.
* `likes`: `id`, `user_id` (FK to `profiles.id`), `post_id` (FK to `posts.id`).
* `comments`: `id`, `post_id` (FK to `posts.id`), `author_id` (FK to `profiles.id`), `content`, `created_at`.
* `user_preferences`: `id`, `user_id`, `target_author_id`, `preference_status` (`'interested'` | `'not_interested'`).
* `reports`: `id`, `reporter_id`, `reported_post_id`, `reason`, `created_at`.
* `messages`: `id`, `sender_id`, `receiver_id`, `content`, `created_at`, `read` (boolean).

---

## 5. Key Routing Structure
* `(main)` layout group: All main app pages inherit the global navigation and sidebar layout.
  * `/` or `/feeds`: Main feed displaying posts.
  * `/posts/[id]`: Individual single-post view (Comments are directly open by default).
  * `/messages`: Real-time chat & direct messages.
  * `/notifications`: Unread notifications list.
  * `/search`: Search results page for posts and users.

---

## 6. Real-Time Event System (Supabase Realtime)
* **Posts Feed**: Listens to `INSERT` on `posts` for live updates.
* **Likes & Metrics**: Listens to `INSERT`/`DELETE` on `likes` to sync counts without reloading.
* **Comments**: Listens to `INSERT` on `comments` for live comment streams.
* **Messages**: Real-time message reception in active conversations (`chat:${conversationId}`).
* **Sidebar Badges**: Real-time counter indicators on Notifications & Messages navigation buttons.

---

## 7. Current Project Status & Active Features
* **Post Interactions**:
  * Standard `PostCard` restored with functional Share/Copy link.
  * Three-dots context menu features: **Interested**, **Not Interested**, and **Report**.
  * Edit & Delete modals adhere strictly to Sharp UI (`rounded-none`).
* **Preferences Logic**:
  * **Not Interested**: Excludes future posts from that author in the Feed and mutes mention notifications. Does **not** affect DMs or delete past fetched UI state.
  * **Interested**: Reverts the `'not_interested'` preference state.
* **Single Post View (`/posts/[id]`)**: Renders within the `(main)` layout with an always-open comments list.