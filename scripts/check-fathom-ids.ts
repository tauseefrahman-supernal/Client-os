import { config } from 'dotenv';
import { resolve } from 'path';
import { createAdminClient } from '../src/lib/supabase/admin';

config({ path: resolve(process.cwd(), '.env.local') });

async function check() {
  const supabase = createAdminClient();
  const { data } = await supabase.from('transcripts').select('fathom_id, title').limit(3);
  console.log('\nSample Fathom IDs:');
  data?.forEach((t: any) => console.log(`  ${t.fathom_id} - ${t.title.substring(0, 40)}`));
}

check();
