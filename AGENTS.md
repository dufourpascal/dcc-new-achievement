# Repository Guide

## Project Snapshot
`dcc-new-achievement` is a local-first Next.js app for creating game-style achievement cards.

It supports:
- AI generation of title/card text/reward/image prompt through the local `codex` CLI.
- Editing and saving achievements by category.
- Local image upload and card image attachment.
- PNG export of achievement cards.

## Tech Stack
- Next.js 16 (App Router), React 19, TypeScript
- Zod for request/data validation
- Node.js filesystem storage (no external database)

## Repository Layout
- `app/`: pages and API routes
- `components/`: UI/editor/card/export components
- `lib/`: storage, Codex integration, types, image rendering
- `data/achievements/`: local JSON achievement records
- `public/uploads/`: uploaded image files

## Run Locally
1. `pnpm install`
2. Install and authenticate the `codex` CLI (required for generation)
3. `pnpm dev`
4. Open `http://localhost:3210`

## Commands
- `pnpm dev`: start local dev server on port 3210
- `pnpm lint`: run ESLint
- `pnpm build`: production build
- `pnpm start`: run production server on port 3210

## Development Notes
- Keep secrets out of git; use local environment variables when needed.
- Keep API and storage changes type-safe with Zod schemas in `lib/types.ts`.
- Preserve the local JSON storage contract used by `lib/storage.ts`.
