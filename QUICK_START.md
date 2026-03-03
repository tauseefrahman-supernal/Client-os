# Quick Start Guide

## ✅ Phase 0 Complete - Ready to Use!

Everything is set up. Follow these 3 simple steps:

---

## Step 1: Create Admin User

Run this command in your terminal (in the project directory):

```bash
npx tsx scripts/create-admin-user.ts
```

You'll be prompted for:
- **Email**: Your email (e.g., `tauseef@supernal.com` or `admin@supernal.com`)
- **Password**: At least 8 characters
- **Confirm Password**: Same password again

Example:
```
📧 Enter admin email: admin@supernal.com
🔑 Enter password (min 8 chars): ********
🔑 Confirm password: ********

✅ Admin user created!
```

---

## Step 2: Seed Test Data

This creates sample clients, deals, transcripts, and hours so you can see the system working:

```bash
npx tsx scripts/seed-test-data.ts
```

This will create:
- 3 test clients (W23, Heritage, VHC)
- 3 deals (2 in delivery, 1 in scoping)
- 2 transcripts
- 140+ hours entries

---

## Step 3: Start the App

```bash
npm run dev
```

Then open: **http://localhost:3001** (or whatever port it shows)

---

## What You'll See

1. **Login Page** - Enter your admin credentials
2. **Home Page** - Placeholder showing "System initializing"

The home page is currently just a placeholder because Phase 1 (Delivery Engine) hasn't been built yet. But your data is in the database and ready!

---

## Verify Your Data

To confirm everything worked, open your Supabase dashboard:
1. Go to https://app.supabase.com
2. Select your project
3. Go to "Table Editor"
4. Check these tables:
   - `clients` - Should have 3 clients
   - `deals` - Should have 3 deals
   - `transcripts` - Should have 2 transcripts
   - `hours_entries` - Should have ~140 entries

---

## Next: Phase 1 - Delivery Engine

Once you've logged in successfully, let me know and I'll build:

### Core Dashboards:
- **Home Dashboard** - Pipeline stats and "needs attention" alerts
- **Delivery Dashboard** - All active projects with health status
- **Client Detail Pages** - Deep dive into any client with tabs

### Key Features:
- Transcript timeline for each client
- Hours burndown charts
- Scope creep management
- AI-powered weekly digests

**Ready to continue?** Just say "continue" or "build Phase 1"!

---

## Troubleshooting

### "Missing Supabase credentials"
- Make sure you're in the project directory when running the script
- Check that `.env.local` exists and has your Supabase credentials

### "Port 3000 in use"
- The app will automatically use port 3001 (or next available port)
- Check the terminal output for the actual URL

### Can't login
- Double-check your email and password
- Make sure the admin user was created successfully (check the output)
- Try creating a new user with a different email
