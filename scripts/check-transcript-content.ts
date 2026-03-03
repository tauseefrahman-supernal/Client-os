import { config } from 'dotenv';
import { resolve } from 'path';
import { createAdminClient } from '../src/lib/supabase/admin';

config({ path: resolve(process.cwd(), '.env.local') });

async function checkContent() {
  const supabase = createAdminClient();

  const { data: transcripts } = await supabase
    .from('transcripts')
    .select('id, title, summary, full_text, transcript_type, deals!inner(clients!inner(name))')
    .limit(5);

  console.log('\nSample Transcripts:\n');
  transcripts?.forEach((t: any) => {
    console.log(`Title: ${t.title}`);
    console.log(`Client: ${t.deals?.clients?.name}`);
    console.log(`Type: ${t.transcript_type}`);
    console.log(`Has summary: ${!!t.summary}`);
    console.log(`Has full_text: ${!!t.full_text}`);
    if (t.summary) {
      console.log(`Summary preview: ${t.summary.substring(0, 100)}...`);
    }
    if (t.full_text) {
      console.log(`Text preview: ${t.full_text.substring(0, 100)}...`);
    }
    console.log('---\n');
  });
}

checkContent();
