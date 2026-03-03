# Integrations

## Fathom API

### Overview
Fathom is the meeting recording and transcription tool. We pull transcripts and action items to map against clients.

### Authentication
- API key-based authentication
- Header: `Authorization: Bearer {FATHOM_API_KEY}`

### Endpoints (to confirm with actual API docs)

**List Recordings**
```
GET /api/recordings
Query params:
  - since: ISO date string (optional)
  - limit: number (default 100)
  - offset: number (default 0)

Response:
{
  "recordings": [
    {
      "id": "rec_abc123",
      "title": "W23 Week 8 Check-in",
      "created_at": "2025-01-26T14:00:00Z",
      "duration_seconds": 2700,
      "participants": ["Johnny", "Client Name", "Tauseef"],
      "status": "processed"
    }
  ],
  "total": 847,
  "has_more": true
}
```

**Get Transcript**
```
GET /api/recordings/{id}/transcript

Response:
{
  "id": "rec_abc123",
  "segments": [
    {
      "speaker": "Johnny",
      "start_time": "00:00:15",
      "end_time": "00:00:45",
      "text": "Tell me about the main challenge..."
    }
  ],
  "full_text": "Complete transcript text..."
}
```

**Get Action Items**
```
GET /api/recordings/{id}/action-items

Response:
{
  "action_items": [
    {
      "id": "ai_123",
      "text": "Send API documentation to client",
      "assignee": "Tauseef",
      "due_date": "2025-01-28"
    }
  ]
}
```

### Client Mapping Strategy

1. **Participant Name Matching**
   - Extract participant names from recording
   - Match against known client contact names
   - If match found, link to client's deal

2. **Title Pattern Matching**
   - Look for client/employee names in title
   - E.g., "VHC Vera Week 3" → VHC client

3. **Manual Fallback**
   - Transcripts that can't be auto-mapped go to "Unmapped" queue
   - UI for manual client assignment

### Sync Strategy

**Initial Bulk Import**
```typescript
async function bulkImport() {
  let offset = 0;
  const limit = 100;
  
  while (true) {
    const recordings = await fathom.listRecordings({ limit, offset });
    
    for (const recording of recordings) {
      const transcript = await fathom.getTranscript(recording.id);
      const actionItems = await fathom.getActionItems(recording.id);
      
      const clientMatch = await mapToClient(recording, transcript);
      
      await saveTranscript({
        fathom_id: recording.id,
        deal_id: clientMatch?.dealId,
        title: recording.title,
        meeting_date: recording.created_at,
        duration_minutes: Math.round(recording.duration_seconds / 60),
        participants: recording.participants,
        full_text: transcript.full_text,
        action_items: actionItems,
        client_match_confidence: clientMatch?.confidence
      });
    }
    
    if (!recordings.has_more) break;
    offset += limit;
  }
}
```

**Scheduled Sync (every 6 hours)**
```typescript
async function incrementalSync() {
  const lastSync = await getLastSyncTime();
  const newRecordings = await fathom.listRecordings({ since: lastSync });
  
  for (const recording of newRecordings) {
    // Same processing as bulk import
  }
  
  await updateLastSyncTime(new Date());
}
```

---

## SuperOps API

### Overview
SuperOps is the PSA/ticketing system where hours are tracked. We pull time entries to compare against scoped hours.

### Authentication
- API key-based authentication
- Header: `X-API-Key: {SUPEROPS_API_KEY}`

### Endpoints (to confirm with actual API docs)

**List Time Entries**
```
GET /api/time-entries
Query params:
  - project_id: string (optional)
  - since: ISO date string (optional)
  - until: ISO date string (optional)
  - limit: number
  - offset: number

Response:
{
  "time_entries": [
    {
      "id": "te_abc123",
      "project_id": "proj_w23",
      "date": "2025-01-26",
      "hours": 4.5,
      "description": "Dean integration work",
      "user": {
        "id": "user_123",
        "name": "Mason Engineer"
      },
      "billable": true
    }
  ],
  "total": 156
}
```

**List Projects**
```
GET /api/projects

Response:
{
  "projects": [
    {
      "id": "proj_w23",
      "name": "W23 - Coco/Dean",
      "status": "active",
      "created_at": "2024-11-01"
    }
  ]
}
```

### Mapping Strategy

**Project to Deal Mapping**
- SuperOps project name → Deal employee_name or client_name
- Create lookup table: superops_project_id → deal_id
- Manual mapping UI for edge cases

**Module Mapping (Optional)**
- Time entry description → Module name pattern matching
- Allow manual module assignment
- Or aggregate at deal level only

### Sync Strategy

```typescript
async function syncHours(dealId: string, superopsProjectId: string) {
  const lastSync = await getLastHoursSync(dealId);
  
  const entries = await superops.getTimeEntries({
    project_id: superopsProjectId,
    since: lastSync
  });
  
  for (const entry of entries) {
    await upsertHoursEntry({
      deal_id: dealId,
      superops_id: entry.id,
      date: entry.date,
      hours: entry.hours,
      description: entry.description,
      worker_name: entry.user.name,
      billable: entry.billable
    });
  }
}
```

---

## Claude API

### Overview
Used for the AI context agent, proposal generation, and summarization.

### Authentication
```typescript
import Anthropic from '@anthropic-ai/sdk';

const anthropic = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY
});
```

### Context Agent Usage

```typescript
async function queryAgent(question: string, context: string) {
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 2048,
    system: `You are a context agent for Supernal's client operations system.
You have access to meeting transcripts, scope documents, and project data.
When answering questions:
- Be specific and cite sources (transcript dates, scope versions)
- If comparing scopes, list concrete similarities
- If you can't find relevant information, say so
- Format responses clearly with sections if needed`,
    messages: [
      {
        role: 'user',
        content: `Context from relevant transcripts and documents:

${context}

---

Question: ${question}`
      }
    ]
  });
  
  return response.content[0].text;
}
```

### Proposal Generation

```typescript
async function generateProposalDraft(transcript: string) {
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 4096,
    system: `You are helping generate proposal drafts for Supernal's AI employee engagements.
Extract key information from the discovery call transcript and format as a proposal draft.`,
    messages: [
      {
        role: 'user',
        content: `Based on this discovery call transcript, generate a proposal draft.

Transcript:
${transcript}

---

Please provide:
1. PROBLEM STATEMENT: What business problem did the client describe?
2. PROPOSED SOLUTION: High-level description of how an AI employee could help
3. ROI STATEMENT: Any ROI/impact statements from the client
4. SUGGESTED MODULES: List 3-5 potential scope modules based on the needs discussed
5. KEY QUOTES: 3-5 important quotes from the client (with approximate timestamps if visible)

Format as JSON.`
      }
    ]
  });
  
  return JSON.parse(response.content[0].text);
}
```

### Summarization

```typescript
async function summarizeTranscript(transcript: string) {
  const response = await anthropic.messages.create({
    model: 'claude-sonnet-4-20250514',
    max_tokens: 1024,
    messages: [
      {
        role: 'user',
        content: `Summarize this meeting transcript in 2-3 paragraphs, focusing on:
- Key decisions made
- Action items identified
- Any concerns or risks raised
- Next steps

Transcript:
${transcript}`
      }
    ]
  });
  
  return response.content[0].text;
}
```

---

## OpenAI Embeddings API

### Overview
Used for generating vector embeddings for RAG search.

### Usage

```typescript
import OpenAI from 'openai';

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

async function generateEmbedding(text: string): Promise<number[]> {
  const response = await openai.embeddings.create({
    model: 'text-embedding-3-small',
    input: text,
    dimensions: 1536
  });
  
  return response.data[0].embedding;
}
```

### Chunking Strategy

```typescript
function chunkText(text: string, maxTokens: number = 500): string[] {
  // Split by paragraphs first
  const paragraphs = text.split(/\n\n+/);
  const chunks: string[] = [];
  let currentChunk = '';
  
  for (const para of paragraphs) {
    // Rough token estimate: ~4 chars per token
    const estimatedTokens = (currentChunk + para).length / 4;
    
    if (estimatedTokens > maxTokens && currentChunk) {
      chunks.push(currentChunk.trim());
      currentChunk = para;
    } else {
      currentChunk += '\n\n' + para;
    }
  }
  
  if (currentChunk.trim()) {
    chunks.push(currentChunk.trim());
  }
  
  return chunks;
}
```

---

## Slack Integration (Future)

### Overview
Send notifications and weekly digests to Slack channels.

### Setup
- Create Slack app with incoming webhooks
- Get webhook URL for target channel

### Usage

```typescript
async function sendToSlack(webhookUrl: string, message: SlackMessage) {
  await fetch(webhookUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(message)
  });
}

// Weekly digest notification
await sendToSlack(SLACK_WEBHOOK, {
  blocks: [
    {
      type: 'header',
      text: { type: 'plain_text', text: '📊 W23 Weekly Digest' }
    },
    {
      type: 'section',
      text: {
        type: 'mrkdwn',
        text: `*Week of Jan 20-26*\n\nHours: 45/400 (11%)\nProgress: Build phase\nHealth: ✅ On Track`
      }
    }
  ]
});
```

---

## Environment Variables

```bash
# Supabase
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
SUPABASE_SERVICE_ROLE_KEY=eyJ...

# AI
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...

# Integrations
FATHOM_API_KEY=...
SUPEROPS_API_KEY=...

# Slack (optional)
SLACK_WEBHOOK_URL=https://hooks.slack.com/services/...
```
