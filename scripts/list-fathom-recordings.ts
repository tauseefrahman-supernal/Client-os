import { config } from 'dotenv';
import { resolve } from 'path';
import { FathomClient } from '../src/lib/fathom/client';

config({ path: resolve(process.cwd(), '.env.local') });

async function listRecordings() {
  const client = new FathomClient();
  const recordings = await client.listRecordings({ limit: 10 });

  console.log(`\nTotal recordings: ${recordings.length}\n`);

  recordings.forEach((r, i) => {
    console.log(`${i + 1}. ${r.title}`);
    console.log(`   ID: ${r.id}`);
    console.log(`   Created: ${r.created_at}`);
    console.log(`   Duration: ${Math.floor((r.duration || 0) / 60)} min`);
    console.log(`   Participants: ${r.participants?.map(p => p.name).join(', ') || 'None'}`);
    console.log('');
  });
}

listRecordings().catch(console.error);
