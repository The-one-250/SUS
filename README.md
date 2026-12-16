# SUS

The static homepage and profile UI use Lucide icons from the unpkg CDN. The
pages need an internet connection to render those icons; button labels and
accessible names remain available if the icon script does not load.

## DIVE AI profile setup

The profile page uses Firebase Authentication (Google and email/password) and
Cloud Firestore. To enable it:

1. Create a Firebase project and register a web app.
2. Enable Google and Email/Password under Authentication providers.
3. Add the Firebase web app's `apiKey`, `authDomain`, `projectId`, and `appId`
   to `firebaseConfig` in `script.js`. These are client configuration values;
   never put service-account credentials in browser code.
4. Create a Firestore database and deploy the rules in `firestore.rules`.
5. Add the site's host (and `localhost` for local development) to Firebase
   Authentication's authorized domains. Serve the files over HTTP(S), not
   directly from `file://`.

The profile document is stored at `users/{uid}` and the Firestore rules restrict
access to the signed-in user who owns that UID. Conversation history is not
persisted yet; the profile page marks that feature as unavailable until
conversation storage is connected.

## Sustainability and permissions

DIVE's homepage is centered on sustainability. The profile page's Privacy &
Permissions section stores user choices in browser storage and, when signed in,
in the user's Firestore profile. These are client-side preferences, not a
security boundary; any connected backend must independently authorize tools
and data access. Browser permission prompts remain required.

Camera access is off by default and starts only after the user enables it in
Privacy & Permissions and activates the camera on the homepage. The preview
stays local until the user chooses Analyze; only that captured frame is sent to
the authenticated backend. The stream stops when leaving the page or choosing
Stop camera. Location access and external actions are not implemented.

## Appearance and language

Theme Preferences offer Dark, Light, Midnight, Warm, and System. The selected
theme defaults to Midnight and is saved in browser storage; an existing saved
choice is preserved. It can also be saved in signed-in profile
preferences; System follows the device color-scheme preference. The homepage
language selector supports English, French, Arabic, Kiswahili, Kinyarwanda,
Spanish, Portuguese, Hausa, Mandarin Chinese, and Hindi.

The profile page's Appearance section is separate from colour themes. It
personalizes layout, voice visuals, component shapes, workspace sizing and
position, backgrounds, and visual accessibility. Changes preview immediately
and save locally; signed-in users can save them to their Firestore profile or
reset them to defaults. Split workspace with voice primary is the default.
On the homepage, voice and chat share one conversation and are both visible
initially; Switch to Chat focuses the chat view, and Return to Voice Assistant
restores the combined view without clearing messages. On mobile, voice stays
above chat. Real task activity can open a dedicated workspace instead of
keeping the interface fixed in split-screen. The layout also adapts for tablet
portrait/landscape, short landscape viewports, touch controls and device safe
areas.

## Dynamic assistant activity UI

The chat renderer accepts activity updates from a connected backend through
`window.DIVEUI.updateActivity({ requestId, phase, message, title, result })`,
or a `dive:activity` custom event with the same object as its `detail`.
Supported phases include `thinking`, `searching`, `analyzing`, `vision`,
`document`, `chart`, `speaking`, `listening`, `transcribed`,
`listening_stopped`, `completed`, and `error`. Completion results can include
text, sections, research sources, document text, chart data, image URLs,
annotations, and follow-up suggestions. Content is rendered as text and safe
links, not injected HTML.

Only send activity updates when those operations are actually happening. The
assistant endpoint now streams real Gemini text and grounded search sources as
NDJSON; these events select matching workspaces while preserving the shared
chat. The browser's speech synthesis reads completed responses aloud by
default, independently from microphone permission. Voice selection and rate
are device-local preferences. Speech recognition and speech synthesis support
varies by browser and installed language voices.

## Backend assistant foundation

The Express backend lives in `backend/`. It provides `GET /healthz` and an
authenticated, streaming `POST /api/assistant`. The route derives an initial
task capability from the request text and uploaded file, authorizes it
server-side, then calls Gemini through the server-only provider in
`backend/src/ai/`. It supports conversational answers, Google Search grounding,
image/PDF analysis, plain-text/CSV input, coding, translation, learning and
sustainability-oriented prompts. Research links are built only from Gemini
grounding metadata. Text-only requests are classified by a structured Gemini
intent call without tools; tool-bearing work is separately authorized before
the response generation call. CSV uploads receive bounded numeric summaries
and interactive chart data computed directly from the uploaded rows. Coding
responses with fenced code include an editable and copyable code workspace.

The current implementation is a first vertical slice, not the complete
platform described in the DIVE roadmap. It does not persist conversations
across devices, run generated code, provide general-purpose spreadsheet
analytics beyond the CSV summary/chart, process Office formats, or implement
arbitrary external actions. The browser retains the current conversation in
memory and sends bounded context with each request. Unsupported attachment
formats fail explicitly; supported attachments are images, PDFs, plain text
and CSV.

Gemini requests use the server-side `GEMINI_API_KEY` through the
`x-goog-api-key` request header. The key is never sent to the browser or written
to request logs. The selected model is configurable; Google API/model
availability and account billing must be verified by the operator.

To run it in Codespaces:

1. Run `cd backend && npm install`.
2. Copy `.env.example` to `.env` and set `FRONTEND_ORIGINS` to the exact origin
   serving the frontend. The default is for a local development server at
   `http://localhost:5500`; use the Codespaces forwarded HTTPS origin when
   serving the frontend there. Wildcard origins and non-local HTTP origins are
   rejected.
3. Configure `GEMINI_API_KEY`, `FIREBASE_PROJECT_ID`, local Application Default
   Credentials, and the server-controlled `ENABLED_AI_CAPABILITIES` list.
   `chat` is denied unless explicitly enabled; every response uses the chat
   capability, and additional capabilities must also be enabled for their
   matching tasks. Sensitive capabilities require consent read from the
   signed-in user's `users/{uid}.permissionSettings` Firestore document.
4. Configure Firebase web-app values in `script.js`. For local development,
   the homepage on localhost uses `http://localhost:8080/api/assistant`
   automatically. For a deployed frontend, set the empty
   `dive-assistant-endpoint` meta value in `home.html` to the exact HTTPS
   assistant endpoint, or inject `window.DIVE_CONFIG.assistantEndpoint`.
5. Run `npm run dev`, then check `http://localhost:8080/healthz`.
6. Run `npm test` from `backend/` for the backend tests.

Firebase Admin uses Application Default Credentials and verifies ID tokens
with revocation checking. For local authenticated requests, configure ADC for
the intended Firebase project (for example, with `gcloud auth application-default
login`) and set `FIREBASE_PROJECT_ID` in `backend/.env` if it cannot be inferred.
The Cloud Run service identity needs only the required Firebase Auth/Firestore
access. Do not put service-account keys in the repository or browser code. The
health endpoint does not require credentials; the protected assistant endpoint
does.

The Dockerfile is prepared for Cloud Run, but this work does not build, deploy,
or configure cloud resources. Firebase project ID, local ADC, Firebase web
configuration, Gemini API key, enabled capability policy and the deployed
frontend's exact CORS origin still need to be supplied. Never put secrets in
`home.html`, `script.js`, or `window.DIVE_CONFIG`.

## Phase 1.6 security controls

The homepage loads the Firebase App and Authentication SDKs. Configure the
existing `firebaseConfig` in `script.js` to enable sign-in; the online assistant
then sends a refreshed Firebase ID token in the `Authorization` header. The
token is not manually stored in browser storage. Guests retain the local
interface, but receive an authentication-required notice when trying to use
the protected assistant endpoint. Requests without files use JSON; requests
with attachments use browser-generated multipart boundaries.

Backend resource settings are read from `backend/.env`:

| Variable | Default | Allowed range / effect |
| --- | ---: | --- |
| `ASSISTANT_RATE_LIMIT_WINDOW_MS` | `60000` | 1,000–86,400,000 ms |
| `ASSISTANT_RATE_LIMIT_MAX` | `20` | 1–10,000 requests per verified user per window |
| `REQUEST_BODY_LIMIT_BYTES` | `524288` | 1 KiB–2 MiB |
| `ASSISTANT_MAX_FILE_SIZE_BYTES` | `5242880` | 1 KiB–10 MiB per file |
| `ASSISTANT_UPLOAD_CONCURRENCY` | `2` | 1–4 multipart requests in flight per process |

Rate limiting runs after Firebase verification and keys only on the verified
Firebase UID, never a body-supplied identity. It uses an in-memory per-process
store, so Cloud Run instances do not share counters; use a shared store and
Cloud Run instance/concurrency limits before relying on a global production
quota. Multipart concurrency bounds memory use to roughly the configured
per-file limit multiplied by in-flight uploads. The app does not trust
`X-Forwarded-For` (`trust proxy` is disabled); no IP-based limits depend on
proxy headers.

The capability authorization interface is in
`backend/src/authorization/capabilities.js`. Administrator policy is controlled
by the server-only `ENABLED_AI_CAPABILITIES` environment variable and defaults
to deny. Sensitive user consent is read server-side from the authenticated
user's `permissionSettings` in Firestore; client-supplied permission flags and
the request's `capability` field do not grant access. The initial intent router
is server-side and authorization is checked before invoking Gemini. User
profile fields never grant administrator roles.

Set `GEMINI_API_KEY` only in the backend's secret environment, and list only
approved capabilities in `ENABLED_AI_CAPABILITIES` (for example,
`chat,sustainability`). Sensitive capabilities must be enabled by server
policy and separately consented to by the user. Their consent fields are
`microphone`, `camera`, `files`, `internet`, or `dataAnalysis`, as appropriate.
Do not grant a capability merely because the browser submitted a permission
flag. The full list of configurable settings is in `backend/.env.example`.

The UI can use local browser speech synthesis without microphone access. Text
responses remain visible if speech is disabled, unsupported, or blocked by
autoplay policy; the user can replay speech from the voice controls. Streaming
text is supported, while streaming audio generation is not implemented.

Conversation history is not yet persisted in Firestore or synchronized across
devices. Cross-device responsiveness is implemented, but cross-device
conversation continuity and saved workspace/task state remain future work.

The locked Firebase dependencies require Node.js 24.12 or newer within the
Node 24 line; the package engine and Cloud Run Docker image now target that
supported LTS runtime.

## DIVE environmental intelligence API connection

SUS exposes a server-side DIVE proxy under `/api/dive`. It uses the existing
Firebase bearer-token authentication and forwards only explicitly allowlisted
DIVE endpoints. The DIVE API key remains in the SUS backend environment; never
put it in `script.js`, HTML, or browser configuration.

Set these variables in the SUS backend deployment environment:

- `DIVE_API_BASE_URL`: the deployed DIVE HTTPS API base URL (for example,
  the service origin; do not include an endpoint path).
- `DIVE_API_KEY`: the matching server-side DIVE API key.
- `DIVE_API_TIMEOUT_MS`: optional upstream timeout in milliseconds (default
  20000).

Both URL and key must be configured together. The URL must use HTTPS outside
local development. Authenticated frontend requests use the SUS backend, for
example `GET /api/dive/health` or
`POST /api/dive/forest/analyze`, and include the existing
`Authorization: Bearer <Firebase ID token>` header. The proxy returns a
safe service error if DIVE is not configured or unavailable. Unknown paths
and methods are rejected.

The existing `/api/assistant` Gemini streaming endpoint is unchanged. This
backend connection does not itself add DIVE controls to the visible homepage;
the frontend must call the new `/api/dive/*` endpoints to display DIVE
features. DIVE's upstream integrations and data limitations remain those of
the DIVE service itself.
