import { config } from 'dotenv';
import { resolve } from 'path';

config({ path: resolve(process.cwd(), '.env.local') });

async function debugResponse() {
  const apiKey = process.env.FATHOM_API_KEY;
  const baseUrl = process.env.FATHOM_API_URL;

  const response = await fetch(`${baseUrl}/meetings?limit=1`, {
    headers: {
      'X-Api-Key': apiKey!,
      'Content-Type': 'application/json',
    },
  });

  const data = await response.json();
  console.log('\nFull API Response:');
  console.log(JSON.stringify(data, null, 2));

  if (data.items && data.items.length > 0) {
    console.log('\n\nFirst Item Keys:');
    console.log(Object.keys(data.items[0]));

    console.log('\n\nFirst Item Structure:');
    console.log(JSON.stringify(data.items[0], null, 2));
  }
}

debugResponse().catch(console.error);
