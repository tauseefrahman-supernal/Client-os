# Vera, AI Enrollment Advocate | Veterans Home Care
## Internal Technical Scope — Mason Reference

**Client:** Veterans Home Care (VHC)
**AI Employee:** Vera — Enrollment Advocate
**Owner:** Field Engineering Lead (Supernal Mason Team)
**Stage:** Pre-Implementation Technical Scope
**Date:** January 2026
**Total Hours:** 400

---

## 1. Business Context

VHC assists veterans and surviving spouses in obtaining VA Aid & Attendance benefits. They receive ~2,000 leads/month but only ~50 convert to submitted Fully Developed Claims (FDCs). ~450 leads perpetually stuck in "work-in-process" due to insufficient follow-up capacity.

**Client's Explicit Problem Statement (from transcript):**
> "We have on an ongoing basis, you know, like 450 prospects that kind of get stuck in this production process of getting them their getting their docs and completing the files. And we end up, you know, a sizable percentage of them drop off each month because lag time in following up."

**Client's Explicit Need:**
> "We need the ability to really step up the scale of contact and follow up on those queries to the client and family and stay on top of them like a fly on shed."

**ROI Threshold (client stated):**
> "Only need to convert three or four previously lost leads to break even."

**Key Constraint:**
Human must review and submit final FDC packet. Vera handles coordination, not compliance decisions.

---

## 2. System Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           ENTRY POINTS                                   │
├──────────────┬──────────────┬──────────────┬───────────────────────────┤
│   Inbound    │   Website    │   Outbound   │       SMS Response        │
│    Voice     │    Form      │    Voice     │        (Twilio)           │
│   (Retell)   │  (Webhook)   │   (Retell)   │                           │
└──────┬───────┴──────┬───────┴──────┬───────┴─────────────┬─────────────┘
       │              │              │                     │
       └──────────────┴──────────────┴─────────────────────┘
                                   │
                                   ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      n8n ORCHESTRATION LAYER                             │
│                                                                          │
│  ┌─────────────────┐  ┌─────────────────┐  ┌─────────────────┐          │
│  │  Lead Router    │  │  Outbound Queue │  │  Escalation     │          │
│  │  & Classifier   │  │  Manager        │  │  Handler        │          │
│  └─────────────────┘  └─────────────────┘  └─────────────────┘          │
│                                                                          │
│  Scheduled Jobs:                                                         │
│  • 8:00 AM - Pull outbound queue from Maximizer                         │
│  • 5:00 PM - Generate daily digest                                      │
│  • Hourly  - Check for at-risk leads (approaching 14-day threshold)     │
└──────────────────────────────────┬──────────────────────────────────────┘
                                   │
         ┌─────────────────────────┼─────────────────────────┐
         │                         │                         │
         ▼                         ▼                         ▼
┌─────────────────┐      ┌─────────────────┐      ┌─────────────────┐
│  VERA           │      │  MAXIMIZER      │      │  DATA LAYER     │
│  (Retell + LLM) │      │  (CRM)          │      │  (Supabase)     │
│                 │      │                 │      │                 │
│ • Conversations │      │ • Lead records  │      │ • Call logs     │
│ • Function calls│◄────►│ • Custom fields │◄────►│ • Metrics       │
│ • Escalation    │      │ • Activities    │      │ • Stage history │
│   detection     │      │ • Doc status    │      │                 │
└─────────────────┘      └─────────────────┘      └────────┬────────┘
                                                          │
                    ┌─────────────────────────────────────┤
                    │                                     │
                    ▼                                     ▼
           ┌─────────────────┐                   ┌─────────────────┐
           │  SLACK          │                   │  LOVABLE        │
           │  (Notifications)│                   │  (Dashboard)    │
           │                 │                   │                 │
           │ • ITF needed    │                   │ • Pipeline view │
           │ • FDC Ready     │                   │ • Vera activity │
           │ • Escalations   │                   │ • Action queue  │
           │ • At-risk alerts│                   │ • Daily digest  │
           └─────────────────┘                   └─────────────────┘
```

---

## 3. Platform Integration Table

| Platform | Owner | Function | API/Integration | Implementation Notes |
|----------|-------|----------|-----------------|---------------------|
| Retell AI | Supernal | Voice (inbound/outbound), conversation management | REST API, Webhooks, Function Calling | Phone number provisioning required. Function calls execute during conversation for real-time CRM updates. |
| Maximizer CRM | VHC | System of record for leads, status, documents | REST API | Need to validate API tier (Enterprise has full access). Unknown rate limits. Custom field mapping required. |
| n8n | Supernal | Workflow orchestration, scheduling, routing | Native | Self-hosted or cloud instance. Handles all event routing between systems. |
| Twilio | Supernal | SMS reminders and document requests | REST API | Outbound only in v1. No 2-way parsing. |
| Supabase | Supernal | Call logs, metrics, operational data | PostgreSQL + REST | Dashboard queries this layer. Stores data Maximizer doesn't need. |
| Lovable | Supernal | Dashboard UI | Frontend framework | Lightweight React app. Connects to Supabase. |
| Slack | VHC | Real-time notifications | Webhooks | Client provides channel. We send via incoming webhook. |
| Email | VHC | Daily digest delivery | SMTP or SendGrid | Client provides sending credentials or we use Supernal sender. |

---

## 4. Scope of Work

### Module 3.1: Lead Intake & Immediate Engagement

**Objective:** Ensure every lead is contacted immediately so no opportunity cools.

**Outcome:** Every inbound call answered by Vera. Every website submission triggers callback within minutes. Lead classified and CRM updated in real-time.

**Platforms:** Retell AI, n8n, Maximizer, Twilio (optional SMS confirmation)

**Triggers:**
- Inbound call to Vera's number
- Website form webhook received
- Manual "needs outreach" flag in Maximizer

**Data Points:**
- Lead contact info (name, phone, email)
- Classification (Veteran / Surviving Spouse / Proxy)
- Referral source
- Initial notes from conversation
- Consent captured (Y/N)
- Call outcome (qualified, callback scheduled, ineligible, no answer)

**Automation Logic:**

A) **Inbound Call Handling**
1. Retell answers call with Vera greeting
2. Vera states call is recorded, asks consent
3. Vera asks: "Are you calling about yourself or someone you care for?"
4. Based on response, classify as Veteran, Surviving Spouse, or Proxy
5. Function call: Create/update lead in Maximizer with classification
6. Route to Module 3.2 (Qualification) or schedule callback if timing is bad

B) **Website Form Response**
1. n8n receives webhook from website form submission
2. n8n creates lead in Maximizer (if not exists) or updates existing
3. n8n triggers Retell to initiate outbound call to lead
4. Vera references form data: "I see you submitted a form about Aid & Attendance benefits..."
5. Same classification and routing as inbound

C) **Voicemail Handling**
1. Retell detects voicemail
2. Vera leaves scripted message with callback number
3. n8n schedules retry attempt
4. Maximizer updated with "voicemail left" status

D) **No Answer Handling**
1. After X rings (configurable), mark as no answer
2. n8n schedules retry
3. After 3 no-answers, send SMS: "We tried to reach you about your VA benefits inquiry. Please call us back at [number]."

**Client Notes:**
- Need to confirm website form webhook capability
- Need phone number decision (new vs existing)
- Need disclosure language for call recording

**Mason Discovery:**
- What is the website platform? Can it send webhooks?
- What fields are captured on the website form?
- What is the existing Maximizer lead creation process?
- Are there existing lead sources beyond website and inbound calls?

**Implementation Notes:**
- Retell system prompt must include: VHC context, compliance disclosures, classification logic, escalation triggers
- Function definitions needed: create_lead, update_lead, log_activity, trigger_callback
- Consider warm transfer capability to enrollment team for immediate escalation

**Hour Breakdown:**
| Task | Hours |
|------|-------|
| Retell account setup + phone provisioning | 4 |
| Inbound call flow design + prompts | 12 |
| Website webhook integration | 6 |
| Maximizer lead create/update integration | 14 |
| Voicemail + no-answer logic | 8 |
| SMS confirmation (Twilio) | 4 |
| Testing + refinement | 7 |
| **Module 3.1 Total** | **55** |

---

### Module 3.2: Eligibility Qualification & ITF Coordination

**Objective:** Determine plausible eligibility and coordinate ITF filing with the team.

**Outcome:** Every lead receives structured qualification. Plausibly eligible leads trigger ITF notification. CRM updated with eligibility posture. Escalations routed appropriately.

**Platforms:** Retell AI, n8n, Maximizer, Slack

**Triggers:**
- Lead classified and ready for qualification (from Module 3.1)
- Scheduled qualification callback
- ITF filing confirmed by team

**Data Points:**
- Claimant type (Veteran / Surviving Spouse)
- Wartime service period (Y/N, which era if captured)
- Discharge status (Honorable / Other than Dishonorable / Dishonorable)
- Age or disability status
- Functional care needs (ADL assistance, supervision, homebound)
- Eligibility posture (Likely Eligible / Needs Review / Likely Ineligible)
- ITF status (Not Filed / Notification Sent / Filed / Confirmed)
- Escalation reason (if applicable)

**Automation Logic:**

A) **Veteran Qualification Path**
1. Vera asks: "When did you serve in the military, and in which branch?"
2. Vera validates against wartime periods (WWII, Korea, Vietnam, Gulf, etc.)
3. Vera asks: "What type of discharge did you receive?"
4. If dishonorable → compassionate ineligibility explanation
5. Vera asks: "Are you over 65, or do you have a permanent disability?"
6. Vera asks functional need questions: "Do you need help with daily activities like bathing, dressing, or eating? Do you need someone to watch over you for safety reasons?"
7. Based on responses, set eligibility posture
8. Function call: Update Maximizer with qualification data

B) **Surviving Spouse Qualification Path**
1. Vera asks: "Were you married to the veteran at the time of their passing?"
2. Vera asks: "Do you know when and where your spouse served?"
3. Vera asks: "Have you remarried since your spouse passed?"
4. If remarried → route to human for complex determination
5. Same functional need questions as Veteran path
6. Set eligibility posture

C) **ITF Notification Flow**
1. If eligibility posture = Likely Eligible
2. Vera tells lead: "Based on what you've shared, you appear to qualify. Our team will file an Intent to File today to protect your effective date."
3. Function call: Send Slack notification to enrollment team with lead details
4. Slack message format: "🔔 ITF Needed: [Lead Name] - [Phone] - [Claimant Type] - Plausibly eligible. Qualification summary: [notes]"
5. Team member files ITF using existing VHC process
6. Team member confirms in Slack or dashboard
7. n8n receives confirmation, updates Maximizer ITF field
8. Lead progresses to Module 3.3

D) **Escalation Handling**
1. If lead asks about specific rates, program details, complex situations
2. Vera says: "That's a great question. Let me have one of our specialists call you back to discuss that in detail."
3. Function call: Create escalation record with context
4. Slack notification to enrollment team
5. If lead shows emotional distress (crying, frustration detected)
6. Vera softens tone and offers warm transfer: "I can hear this is difficult. Would you like me to connect you with someone right now who can help?"

**Client Notes:**
- Need ITF filing process confirmation (how does team currently file?)
- Need escalation contacts (who receives Slack notifications?)
- Need to confirm which Slack channel

**Mason Discovery:**
- What fields exist in Maximizer for eligibility tracking?
- Is there an ITF field already? What are its values?
- What is the current ITF filing process (portal, phone, fax)?
- What questions does the enrollment team currently ask?

**Implementation Notes:**
- Qualification conversation should feel natural, not interrogative
- Wartime period validation needs reference data (dates)
- Consider conversation memory: if call drops, can resume
- Escalation detection via Retell sentiment analysis + keyword triggers

**Hour Breakdown:**
| Task | Hours |
|------|-------|
| Qualification conversation design | 14 |
| Veteran path implementation | 10 |
| Surviving Spouse path implementation | 8 |
| ITF notification workflow | 8 |
| Escalation handling | 8 |
| Maximizer field mapping + updates | 7 |
| **Module 3.2 Total** | **55** |

---

### Module 3.3: Document Chase & FDC Readiness

**Objective:** Proactively follow up with leads to collect all required documents and alert the team when a file is ready for human review.

**Outcome:** Every lead receives consistent follow-up based on escalation matrix. Document status tracked in Maximizer. FDC Ready status triggers Slack notification. Human-initiated corrections trigger Vera callback.

**Platforms:** Retell AI, n8n, Maximizer, Twilio, Slack, Supabase

**Triggers:**
- Lead enters document collection stage (ITF confirmed)
- Scheduled follow-up due (based on escalation matrix)
- Document marked received in Maximizer
- Lead marked "Needs Correction" by human reviewer
- Lead approaching 14-day escalation threshold

**Data Points:**
- Document checklist (per lead type)
- Each document: status (Required / Received / Not Applicable), received date, notes
- Days since last meaningful progress
- Follow-up attempt count
- Last call outcome
- Escalation tier (0-2, 3-7, 8-14, 14+)
- Correction request notes (from human)

**Automation Logic:**

A) **Daily Queue Generation**
1. n8n runs at 8:00 AM
2. Query Maximizer for leads in document collection stage
3. Calculate days since last progress for each lead
4. Assign escalation tier
5. Sort by priority (higher tier = higher priority)
6. Generate call queue for the day

B) **Outbound Call Execution**
1. n8n triggers Retell for each lead in queue
2. Vera loads lead context via function call before speaking
3. Vera references previous conversations: "Last time we spoke, you mentioned..."
4. Vera states specific missing documents
5. Vera provides guidance on obtaining each document type:
   - DD-214: "You can request this from the National Archives. I can text you the link."
   - Medical form: "Has Dr. [Name] received the form we sent? I can resend it directly."
   - Bank statements: "Most banks let you download these from online banking."
6. Vera offers to send SMS with document list and instructions
7. Function call: Log call outcome in Maximizer and Supabase
8. Schedule next follow-up based on escalation matrix

C) **Escalation Matrix Logic**
```
Days 0-2 (Educational):
  - Tone: Helpful, informational
  - Frequency: Every 2 days
  - Action: Explain what's needed, offer guidance

Days 3-7 (Firm Urgency):
  - Tone: Friendly but direct
  - Frequency: Every 2 days
  - Action: Emphasize benefits of moving quickly

Days 8-14 (Accountability):
  - Tone: Direct, action-focused
  - Frequency: Daily
  - Action: Narrow to specific single action, offer help

Days 14+ (Human Escalation):
  - Action: Stop automated outreach
  - Alert enrollment team via Slack
  - Human decides next steps
```

D) **Document Receipt Handling**
1. When team updates document status in Maximizer to "Received"
2. n8n detects change (polling or manual trigger)
3. Update Supabase for tracking
4. Check if all required documents now received
5. If complete → change status to "FDC Ready"
6. Send Slack: "✅ FDC Ready: [Lead Name] - All documents received"

E) **Human-Initiated Correction Callback**
1. Human reviews packet, finds issue
2. Human marks lead as "Needs Correction" in dashboard
3. Human adds note: "DD-214 missing page 2"
4. n8n triggers Vera to call lead
5. Vera references the specific issue: "Our team noticed we're missing page 2 of your DD-214..."
6. Lead provides corrected document
7. Status returns to document collection, then back to FDC Ready when resolved

F) **SMS Reminders**
1. After each call, offer to send SMS summary
2. SMS includes: missing documents, how to provide them, contact info
3. SMS sent via Twilio
4. Log SMS sent in Supabase

**Client Notes:**
- Need document checklist for Veteran and Surviving Spouse leads
- Need to understand how documents are currently tracked in Maximizer
- Need to confirm document receipt workflow (who updates Maximizer?)

**Mason Discovery:**
- What documents are required for each lead type?
- Are there Maximizer fields for each document status?
- How does the team currently know a document was received?
- What is the current follow-up cadence (or is there none)?
- What guidance does the team give for obtaining specific documents?

**Implementation Notes:**
- Conversation memory critical here—Vera must remember previous discussions
- Document guidance should be specific and actionable
- Consider time-of-day optimization (call during business hours)
- Voicemail scripts should reference specific missing documents

**Hour Breakdown:**
| Task | Hours |
|------|-------|
| Daily queue generation logic | 10 |
| Escalation matrix implementation | 12 |
| Outbound call flow design | 14 |
| Document-specific conversation branches | 12 |
| Conversation memory implementation | 10 |
| SMS integration (Twilio) | 6 |
| FDC Ready detection + notification | 8 |
| Human correction callback flow | 8 |
| Call logging (Supabase) | 5 |
| **Module 3.3 Total** | **85** |

---

### Module 3.4: VHC Dashboard & Daily Visibility

**Objective:** Give VHC clear visibility into pipeline health and Vera's activity without manual investigation.

**Outcome:** Dashboard showing pipeline, activity, and action items. Slack notifications for time-sensitive events. Daily email digest.

**Platforms:** Lovable, Supabase, n8n, Slack, Email

**Triggers:**
- Dashboard load (real-time queries)
- Daily digest schedule (5:00 PM)
- Status changes requiring notification (ITF needed, FDC Ready, escalation, at-risk)

**Data Points:**
- Pipeline counts by stage
- Vera's daily activity (calls, qualifications, docs collected, escalations)
- FDC Ready queue (leads awaiting human review)
- Escalation queue (leads needing human attention)
- At-risk leads (approaching 14-day threshold)
- Week-over-week trends
- Conversion metrics (leads → qualified → FDC Ready → submitted)

**Automation Logic:**

A) **Dashboard Data Layer**
1. Supabase tables:
   - `leads` (mirror of key Maximizer fields, updated via n8n)
   - `calls` (log of all Vera calls with outcomes)
   - `documents` (document status per lead)
   - `daily_metrics` (aggregated daily stats)
2. Views for dashboard queries:
   - Pipeline funnel
   - Today's activity
   - Action queue
   - At-risk leads

B) **Dashboard UI (Lovable)**
1. Pipeline section: Visual funnel with counts per stage
2. Vera's Activity section: Today's calls, qualifications, docs collected
3. Needs Attention section:
   - FDC Ready leads (clickable to see details)
   - Escalations (with context notes)
   - At-risk leads (days without progress)
4. Simple actions:
   - Mark "Needs Correction" + add note
   - Confirm ITF filed
   - Mark escalation resolved

C) **Slack Notifications**
1. ITF Needed: When Vera determines plausible eligibility
2. FDC Ready: When all documents received
3. Escalation: When Vera detects complex/emotional situation
4. At-Risk Alert: When lead reaches 12 days without progress (2-day warning)
5. Format: Clear, actionable, includes lead name and key context

D) **Daily Digest Generation**
1. n8n runs at 5:00 PM
2. Query Supabase for day's metrics
3. Compile summary:
   - Activity stats
   - Pipeline snapshot
   - What needs attention tomorrow
   - At-risk leads
4. Format as readable email
5. Send to configured recipients

E) **Data Sync**
1. n8n periodically syncs Maximizer → Supabase
2. Keeps dashboard data fresh without overloading Maximizer API
3. Sync frequency: Every 15 minutes during business hours

**Client Notes:**
- Need Slack channel for notifications
- Need email recipients for daily digest
- Need to confirm what metrics matter most to leadership

**Mason Discovery:**
- What does leadership want to see daily?
- Who needs access to the dashboard?
- What Slack channel should notifications go to?
- What email addresses for the digest?
- Any specific metrics or KPIs they track today?

**Implementation Notes:**
- Keep dashboard simple—avoid feature creep
- Focus on actionable items, not just metrics
- Digest should be scannable in 30 seconds
- Consider mobile-friendly dashboard design

**Hour Breakdown:**
| Task | Hours |
|------|-------|
| Supabase schema design | 8 |
| Data sync (Maximizer → Supabase) | 12 |
| Lovable dashboard UI | 20 |
| Slack notification workflows | 10 |
| Daily digest generation | 10 |
| Dashboard-triggered actions (corrections, confirmations) | 10 |
| Testing + refinement | 5 |
| **Module 3.4 Total** | **75** |

---

## 5. Discovery, Testing & Deployment

**Hour Allocation: 130**

**Discovery Phase (Weeks 1-2): 40 hours**
- Maximizer API validation: Test auth, CRUD operations, custom fields, rate limits
- Field mapping: Document all relevant Maximizer fields
- Webhook testing: Validate website form integration
- Process confirmation: Walk through current enrollment workflow with client
- Phone number setup: Provision Retell number
- Slack/email configuration: Set up notification channels

**Testing Phase (Weeks 12-13): 50 hours**
- Unit testing: Each function call, each workflow
- Integration testing: End-to-end flows
- Conversation testing: Various lead scenarios, edge cases, escalation triggers
- Load testing: Multiple concurrent calls
- User acceptance testing: Client team tests with real scenarios

**Deployment & Tuning (Weeks 14-16): 40 hours**
- Production deployment
- Monitoring setup
- Script refinement based on early calls
- Dashboard adjustments
- Handoff documentation

---

## 6. Consolidated Mason Discovery Checklist

**Before Kickoff:**
- [ ] Maximizer API documentation obtained
- [ ] Maximizer edition confirmed (affects API access)
- [ ] Test/sandbox environment access
- [ ] Website platform and webhook capability confirmed

**During Discovery:**
- [ ] Maximizer custom field inventory
- [ ] Current ITF filing process documented
- [ ] Document checklist for Veteran leads
- [ ] Document checklist for Surviving Spouse leads
- [ ] Current follow-up cadence (if any)
- [ ] Escalation contacts identified
- [ ] Call disclosure language confirmed
- [ ] Phone number decision made
- [ ] Operating hours confirmed
- [ ] Slack channel designated
- [ ] Daily digest recipients confirmed

**Before Build:**
- [ ] Maximizer API tested and working
- [ ] Website webhook tested
- [ ] Retell account provisioned
- [ ] Phone number active
- [ ] Twilio account configured
- [ ] Slack webhook configured

---

## 7. Client Questions to Ask

**Integration & Access:**
1. Can you provide Maximizer API credentials and documentation?
2. Which Maximizer edition do you use (Essential, Business, Enterprise)?
3. What custom fields exist today for lead tracking?
4. What is your website platform, and can it send webhooks on form submission?

**ITF Process:**
5. What is your current process for filing Intent to File?
6. Who on the team handles ITF filing?
7. How should Vera notify the team when ITF is needed?

**Document Collection:**
8. What documents are required for a Veteran lead vs. Surviving Spouse lead?
9. How is document receipt currently tracked in Maximizer?
10. Who updates document status when something is received?
11. What guidance does your team give for obtaining specific documents (DD-214, medical forms, etc.)?

**Compliance & Operations:**
12. What disclosures must be made at the start of each call?
13. Are there restrictions on call recording or transcript storage?
14. Confirm: financial questions can be asked via voice call (just not chatbot)?
15. What hours should Vera operate?
16. What phone number should Vera use?

**Team & Process:**
17. Who should receive Slack notifications for ITF, FDC Ready, and escalations?
18. Who should receive the daily digest email?
19. Who will be the project champion during implementation?
20. Who on the enrollment team can we interview about current workflow?

---

## 8. Risks & Mitigations

**High Risk:**
| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Maximizer API more limited than expected | CRM updates may require fallback to manual | Medium | Validate API in discovery phase; design manual update prompts as backup |
| Client doesn't respond to Slack notifications | ITF delays, FDC Ready leads sit | Medium | Daily digest as backup; escalation to project champion |

**Medium Risk:**
| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Website form integration complex | Delayed intake automation | Medium | Manual lead entry fallback; prioritize inbound calls |
| Call quality issues in certain regions | Conversation accuracy affected | Low-Medium | Retell handles noise well; confirmation on critical fields |
| Team doesn't update document status promptly | FDC Ready detection delayed | Medium | Training; daily digest surfaces stale leads |

**Low Risk:**
| Risk | Impact | Likelihood | Mitigation |
|------|--------|------------|------------|
| Leads don't respond to increased follow-up | Lower conversion than hoped | Low | Escalation matrix respects boundaries; human judgment for 14+ days |
| Dashboard adoption low | Visibility benefit unrealized | Low | Daily digest provides backup; iterate on design |

---

## 9. Hour Summary

| Module | Hours |
|--------|-------|
| 3.1 Lead Intake & Immediate Engagement | 55 |
| 3.2 Eligibility Qualification & ITF Coordination | 55 |
| 3.3 Document Chase & FDC Readiness | 85 |
| 3.4 VHC Dashboard & Daily Visibility | 75 |
| Discovery, Testing & Deployment | 130 |
| **TOTAL** | **400** |

---

## 10. Key Implementation Decisions

**Retell Configuration:**
- Voice: Natural female voice (confirm with client)
- Language: English (US)
- System prompt: VHC context, compliance, escalation triggers
- Functions: create_lead, update_lead, get_lead_context, log_call, send_notification, trigger_sms

**n8n Workflows:**
- Inbound call webhook handler
- Website form webhook handler
- Daily outbound queue generator
- ITF notification sender
- FDC Ready detector
- Daily digest generator
- Maximizer → Supabase sync

**Supabase Schema:**
- leads (id, maximizer_id, name, phone, email, classification, status, eligibility_posture, itf_status, created_at, updated_at)
- calls (id, lead_id, direction, outcome, duration, notes, escalation_tier, created_at)
- documents (id, lead_id, document_type, status, received_date, notes)
- daily_metrics (date, calls_made, leads_qualified, docs_collected, fdc_ready_count, escalations)

**Lovable Dashboard:**
- React components for pipeline, activity, action queue
- Supabase connection for real-time data
- Simple action buttons (Needs Correction, Confirm ITF, Resolve Escalation)
- Mobile-responsive design

---

*Internal document — not for client distribution*
