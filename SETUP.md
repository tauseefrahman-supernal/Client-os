# Supernal Client OS - Setup Guide

## ✅ Phase 0 Progress: Foundation Complete

The Next.js application is now fully initialized and ready for configuration!

### What's Been Built

✅ **Next.js 14 Application**
- TypeScript configured
- Tailwind CSS with custom theme
- shadcn/ui component library installed (14 components)
- App Router structure
- Development server ready

✅ **Supabase Integration**
- Browser client ([src/lib/supabase/client.ts](src/lib/supabase/client.ts))
- Server client ([src/lib/supabase/server.ts](src/lib/supabase/server.ts))
- Admin client ([src/lib/supabase/admin.ts](src/lib/supabase/admin.ts))
- TypeScript types placeholder

✅ **Authentication System**
- Login page at `/login` with Supernal branding
- Middleware to protect all routes
- Auth utility functions
- Admin user creation script

✅ **Project Structure**
```
supernal-client-os/
├── src/
│   ├── app/
│   │   ├── layout.tsx          # Root layout
│   │   ├── page.tsx            # Home page (placeholder)
│   │   ├── globals.css         # Tailwind styles
│   │   └── login/
│   │       └── page.tsx        # Login page
│   ├── components/
│   │   └── ui/                 # shadcn/ui components (14 files)
│   ├── lib/
│   │   ├── supabase/           # Supabase clients
│   │   ├── auth/               # Auth utilities
│   │   └── utils.ts            # Helper functions
│   └── types/
│       ├── index.ts            # Domain types
│       └── database.ts         # Supabase types (placeholder)
├── scripts/
│   └── create-admin-user.ts    # Admin user creation
├── .env.local                   # Environment variables (needs filling)
└── [config files]
```

---

## 🚀 Next Steps: Database & Credentials Setup

### Step 1: Configure Environment Variables

Open `.env.local` and fill in your Supabase credentials:

```bash
# Supabase Configuration
# Get these from: https://app.supabase.com/project/_/settings/api
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...
SUPABASE_PROJECT_ID=your-project-id

# API Keys (for later phases)
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
FATHOM_API_KEY=...
```

**Where to find Supabase credentials:**
1. Go to [https://app.supabase.com](https://app.supabase.com)
2. Select your project
3. Go to Settings → API
4. Copy the values

---

### Step 2: Deploy Database Schema

The complete database schema is ready in [supabase/schema.sql](supabase/schema.sql).

**To deploy:**

1. Open Supabase SQL Editor:
   - Go to [https://app.supabase.com](https://app.supabase.com)
   - Select your project
   - Click "SQL Editor" in the left sidebar

2. Copy the entire contents of `supabase/schema.sql`

3. Paste into the SQL Editor

4. Click "Run" (or press ⌘+Enter / Ctrl+Enter)

5. Verify success:
   - Go to "Table Editor"
   - You should see 12 tables (clients, deals, scope_versions, modules, etc.)
   - Go to "Database" → "Views" to see 2 views (v_deal_summary, v_delivery_health)

---

### Step 3: Generate TypeScript Types

Once the schema is deployed, generate TypeScript types:

```bash
npm run db:types
```

This will create `src/types/database.ts` with all your Supabase types.

---

### Step 4: Create Admin User

Run the admin user creation script:

```bash
npx tsx scripts/create-admin-user.ts
```

You'll be prompted for:
- **Admin email** (e.g., `tauseef@supernal.com` or `admin@supernal.internal`)
- **Admin password** (min 8 characters, choose something secure)

The script will create the user in Supabase Auth and auto-confirm the email.

---

### Step 5: Test the Application

Start the development server:

```bash
npm run dev
```

Then:
1. Open [http://localhost:3000](http://localhost:3000)
2. You should be redirected to `/login`
3. Sign in with the admin credentials you just created
4. After successful login, you should see the home page

---

## 📋 Phase 0 Checklist

Before moving to Phase 1 (Delivery Engine), verify:

- [ ] `.env.local` has all Supabase credentials filled in
- [ ] Database schema deployed successfully (12 tables + 2 views)
- [ ] `npm run db:types` generated `src/types/database.ts` without errors
- [ ] Admin user created successfully
- [ ] Can log in at `http://localhost:3000/login`
- [ ] After login, see the home page (not redirected back to login)

---

## 🎯 What's Next: Phase 0 Data Import

Once the above is complete, we'll continue with:

### Phase 0.3: Test Data Import
- Import 2-3 test clients from Master Scoping Spreadsheet
- **Required from you:**
  - Master Scoping Spreadsheet (.xlsx file)
  - Column mapping documentation
  - Which 2-3 clients to use for testing

### Phase 0.4: Fathom Integration
- Import transcripts for test clients
- **Required from you:**
  - Fathom API key (already in .env.local)
  - Fathom API documentation or endpoint examples
  - Client contact names for auto-mapping

### Phase 0.5: Hours CSV Upload
- Build CSV upload system
- **Required from you:**
  - Sample SuperOps hours CSV (one client's data)
  - CSV column format documentation

---

## 📞 Support

If you encounter any issues:

1. **Cannot access Supabase dashboard:**
   - Verify you're logged into the correct Supabase account
   - Check project permissions

2. **Database schema fails to deploy:**
   - Check for syntax errors in the SQL
   - Ensure pgvector extension is enabled (Settings → Database → Extensions)

3. **TypeScript errors after `npm run db:types`:**
   - Ensure all tables were created successfully
   - Check that SUPABASE_PROJECT_ID is correct

4. **Cannot create admin user:**
   - Verify SUPABASE_SERVICE_ROLE_KEY is set correctly
   - Check for email format errors

---

## 🔒 Security Notes

- ✅ `.env.local` is gitignored - credentials are safe
- ✅ Service role key only used server-side
- ✅ Authentication middleware protects all routes
- ✅ Row Level Security (RLS) policies configured in database

---

Ready to proceed? Let me know once you've completed Steps 1-5 and I'll continue with the data import!
