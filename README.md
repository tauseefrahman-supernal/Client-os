# Supernal Client OS

Internal operating system for client scoping and delivery operations.

## Quick Start

```bash
# Install dependencies
npm install

# Set up environment variables
cp .env.example .env.local
# Fill in your API keys

# Run development server
npm run dev
```

## Documentation

- **[CLAUDE.md](./CLAUDE.md)** — Main project context (Claude Code reads this automatically)
- **[docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md)** — System design and components
- **[docs/DATA_MODEL.md](./docs/DATA_MODEL.md)** — Database schema details
- **[docs/IMPLEMENTATION_PLAN.md](./docs/IMPLEMENTATION_PLAN.md)** — Phase-by-phase build tasks
- **[docs/INTEGRATIONS.md](./docs/INTEGRATIONS.md)** — API specs for Fathom, SuperOps, Claude
- **[docs/UI_MOCKUPS.html](./docs/UI_MOCKUPS.html)** — Interactive UI preview (open in browser)
- **[docs/REFERENCE_VHC_SCOPE.md](./docs/REFERENCE_VHC_SCOPE.md)** — Gold standard scope format

## Database Setup

1. Create a Supabase project at [supabase.com](https://supabase.com)
2. Run the schema in SQL Editor:
   ```sql
   -- Copy contents of supabase/schema.sql
   ```
3. Generate TypeScript types:
   ```bash
   npm run db:types
   ```

## Tech Stack

- **Frontend:** Next.js 14 (App Router) + Tailwind CSS + shadcn/ui
- **Backend:** Supabase (Postgres + Auth + Storage + Edge Functions)
- **AI:** Claude API + OpenAI Embeddings
- **Deployment:** Vercel

## Build Phases

| Phase | Focus | Timeline |
|-------|-------|----------|
| 0 | Data Foundation + Ingestion | Week 1 |
| 1 | Delivery Engine | Weeks 2-3 |
| 2 | Pipeline Command Center | Weeks 4-5 |
| 3 | AI Context Agent | Weeks 6-8 |
| 4 | Proposal Builder | Weeks 9-10 |
| 5 | Technical SOW Builder | Weeks 11-13 |

## Using with Claude Code

This project is designed to work with Claude Code in VS Code:

1. Open this folder in VS Code
2. Open Claude Code terminal
3. Claude will automatically read `CLAUDE.md` for full project context
4. Start with: "Let's begin Phase 0 - set up the Next.js project and Supabase schema"

## Environment Variables

See `.env.example` for required variables.
