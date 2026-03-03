/**
 * Apply Transcript Classification Schema
 *
 * Adds classification columns to transcripts table via Supabase
 */

import { config } from 'dotenv'
import { resolve } from 'path'
import { createAdminClient } from '../src/lib/supabase/admin'

config({ path: resolve(process.cwd(), '.env.local') })

async function applyClassificationSchema() {
  console.log('\n📋 Applying Transcript Classification Schema')
  console.log('='.repeat(60))

  const supabase = createAdminClient()

  try {
    // Execute the migration SQL
    const { error } = await (supabase as any).rpc('exec_sql', {
      sql: `
        -- Create enum for transcript types if it doesn't exist
        DO $$ BEGIN
          CREATE TYPE transcript_type AS ENUM (
            'client_delivery',
            'sales',
            'internal',
            'internal_client'
          );
        EXCEPTION
          WHEN duplicate_object THEN null;
        END $$;

        -- Add columns if they don't exist
        DO $$ BEGIN
          ALTER TABLE transcripts ADD COLUMN IF NOT EXISTS transcript_type transcript_type;
          ALTER TABLE transcripts ADD COLUMN IF NOT EXISTS classification_confidence INTEGER;
          ALTER TABLE transcripts ADD COLUMN IF NOT EXISTS is_client_facing BOOLEAN DEFAULT false;
          ALTER TABLE transcripts ADD COLUMN IF NOT EXISTS auto_classified BOOLEAN DEFAULT false;
        END $$;

        -- Create indexes if they don't exist
        CREATE INDEX IF NOT EXISTS idx_transcripts_type ON transcripts(transcript_type);
        CREATE INDEX IF NOT EXISTS idx_transcripts_client_facing ON transcripts(is_client_facing);
      `
    })

    if (error) {
      // If RPC doesn't exist, we need to use raw SQL execution through a function
      console.log('\n⚠️  Direct SQL execution not available')
      console.log('   Please run this SQL in Supabase SQL Editor:')
      console.log('\n' + '-'.repeat(60))
      console.log(`
-- Create enum for transcript types
CREATE TYPE transcript_type AS ENUM (
  'client_delivery',   -- Weekly client calls, implementation
  'sales',            -- Pre-sale calls, discovery, scoping
  'internal',         -- Internal team meetings
  'internal_client'   -- Internal discussions about clients
);

-- Add classification columns
ALTER TABLE transcripts
ADD COLUMN transcript_type transcript_type,
ADD COLUMN classification_confidence INTEGER,
ADD COLUMN is_client_facing BOOLEAN DEFAULT false,
ADD COLUMN auto_classified BOOLEAN DEFAULT false;

-- Create indexes
CREATE INDEX idx_transcripts_type ON transcripts(transcript_type);
CREATE INDEX idx_transcripts_client_facing ON transcripts(is_client_facing);
      `)
      console.log('-'.repeat(60))
      console.log('\n📝 Copy the SQL above and run it in:')
      console.log(`   ${process.env.NEXT_PUBLIC_SUPABASE_URL?.replace('https://', 'https://supabase.com/dashboard/project/')}/sql/new`)
    } else {
      console.log('\n✅ Schema updated successfully!')
    }
  } catch (error: any) {
    console.error('\n❌ Error:', error.message)
    console.log('\n📝 Please run the migration SQL manually in Supabase SQL Editor')
  }

  console.log('\n' + '='.repeat(60))
}

if (require.main === module) {
  applyClassificationSchema().catch(console.error)
}

export { applyClassificationSchema }
