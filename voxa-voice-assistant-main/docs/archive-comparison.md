# SUS-main.zip comparison and selective integration

## Scope

The uploaded archive was extracted only into temporary storage and inspected without installing or executing its code. It contains 35 files (about 482 KB expanded): a static HTML/CSS/JavaScript frontend, an Express backend, Firebase/Firestore integration, a Gemini provider, documentation, and backend tests. No database schema export, application records, user export, credentials, or private keys were present.

The connected repository remains the source of truth. The archive is reference material, not a newer drop-in DIVE release.

## Architecture comparison

| Area | Archive | Connected DIVE repository | Decision |
| --- | --- | --- | --- |
| Frontend | Static `home.html`, `profile.html`, large imperative `script.js` | TanStack Start/React voice-first app | Preserve current app; reuse only compatible result behavior |
| Voice | Browser speech recognition/synthesis | Real-time GPT Live with WebRTC, interruption, heartbeat, delegation | Preserve current voice implementation |
| Text AI | Express endpoint streaming Gemini NDJSON | Server function using Responses API | Preserve current server boundary and AI Gateway |
| Authentication | Firebase ID tokens | No account system | Do not import Firebase during a selective improvement |
| Authorization | Firestore consent plus server capability policy | No account-backed consent store | Defer; client flags cannot become a security boundary |
| Rate limits | Per-verified-Firebase-UID, in-memory | No account identity or shared quota store | Defer rather than adding a misleading production limit |
| Persistence | Profile preferences only; no saved conversations | Current-page conversation only | Defer accounts, memory, and cross-device history |
| Provider credentials | Server-side Gemini API key | Lovable-managed AI Gateway credential | Preserve existing credential handling |

## Capability audit

| Capability | Archive status | Current status after selective integration |
| --- | --- | --- |
| Voice-first orb and interruption | Implemented differently | Existing GPT Live flow preserved |
| Shared voice/text conversation | Implemented | Preserved |
| Image/PDF/text understanding | Implemented for supported formats | Preserved; unsupported Office formats now rejected clearly |
| Real research sources | Implemented through Gemini grounding metadata | Integrated through Responses web search and returned URL citations |
| CSV deterministic analysis | Implemented and tested in archive | Ported to TypeScript with focused tests and an interactive result chart |
| Task routing | Model/regex based capability planning | Lightweight server-side routing added to existing chat |
| Coding workspace | Editable/copyable extracted code | Integrated without claiming code execution |
| Adaptive activity UI | NDJSON activity phases and dedicated workspaces | Selective source/chart/code panels integrated; no fake progress phases added |
| Camera snapshots | Explicit activation, stop, local preview, consent checks | Not integrated; needs its own permission and verification pass |
| Appearance/profile settings | Extensive local/Firestore preferences | Not integrated; unrelated visual/profile expansion |
| Conversation memory | Explicitly not persisted in archive | Still not persistent; no feature was falsely marked complete |
| Office document analysis | Explicitly unsupported in archive | Explicitly unsupported in current app |
| Additional languages | Hausa and Hindi available | Added to text and voice language mappings |

## Reused material

- `backend/src/ai/dataAnalysis.js`: CSV parser, numeric summaries, 1,000-row/30-column bounds, and 40-point chart concept.
- `backend/src/ai/orchestrator.js`: task categories and capability-specific instruction patterns.
- `backend/src/ai/geminiProvider.js`: the rule that only provider-returned, validated links become research sources.
- `backend/src/routes/assistant.js`: computed CSV context and fenced-code result extraction concepts.
- `script.js`: source links, sortable charts, editable/copyable code, and honest snapshot-versus-live-vision distinction.
- `README.md`: explicit limitations, permission boundaries, and setup warnings.
- `backend/test/*`: concrete test scenarios adapted for the current TypeScript modules.

## Intentionally not imported

- Express server, Multer uploads, CORS setup, and health endpoint: they would duplicate current request handling.
- Firebase Authentication, Firestore rules/profile storage, and Firebase Admin: importing them would be an account architecture migration, not a selective improvement.
- Gemini provider and API-key handling: the current AI Gateway and selected models remain unchanged.
- Browser speech synthesis/recognition as a second voice stack: the existing GPT Live implementation is more capable and remains primary.
- Static homepage/profile styling and appearance engines: no visual rebuild was requested.
- Camera and live-vision controls: these require explicit permissions, visible activity, stop controls, and honest frame-sampling behavior.
- Archive dependencies and lockfiles: nothing was copied into the current dependency tree.

## Verification boundary

Focused tests validate the ported deterministic rules and the existing route. They do not prove a real web search, provider response, microphone conversation, camera flow, account migration, or persistent storage. Those require their own runtime checks and, where applicable, user consent and architectural approval.
