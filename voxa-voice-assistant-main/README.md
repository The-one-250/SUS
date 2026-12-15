# DIVE — voice-first AI

DIVE opens directly into a voice conversation built around a central animated orb. Voice is primary; the side panel provides text chat, the shared in-memory conversation, file attachments, and task-specific results.

## Current capabilities

- Real-time voice conversations through GPT Live, including interruption, mute, playback recovery, and explicit call ending.
- Text chat through the Responses API with bounded conversation context.
- Image, PDF, plain-text, CSV, and supported source-code attachments, up to four files and 10 MB per file.
- Research requests use the model's real web-search tool. Source links come only from returned URL citations; DIVE does not invent references.
- CSV files up to 256 KiB receive deterministic row, column, minimum, maximum, and mean calculations, plus a sortable chart computed from at most 40 actual rows. Malformed, ragged, oversized, and header-only CSV files are rejected.
- Research sources, CSV findings/charts, and fenced code responses have dedicated result panels. Code can be edited and copied locally; DIVE does not execute it.
- Language selection for auto-detect, English, French, Kinyarwanda, Kiswahili, Spanish, German, Portuguese, Hausa, Hindi, Arabic, and Mandarin Chinese. Voice language is fixed when a call starts.

## Deliberate limitations

- Conversation history lasts for the current page session only. Accounts, cross-device history, and consented long-term memory are not implemented.
- Camera capture, location access, arbitrary external actions, generated-code execution, and general spreadsheet analytics are not implemented.
- Office documents (`.doc`, `.docx`, `.xls`, `.xlsx`, `.ppt`, `.pptx`) are not accepted. Convert documents to PDF or plain text first.
- Account-based consent profiles and per-user rate limits require a separate identity and shared-storage design; browser permission flags are not authorization.
- Voice needs microphone permission, audio playback permission where required, and a network path that supports the call media. Text chat remains available when voice cannot connect.

## Architecture

- `src/hooks/use-live-voice.ts` owns browser microphone, WebRTC, playback, and call cleanup.
- `src/lib/live-relay.server.ts` owns the GPT Live relay, heartbeat forwarding, delegation, and spoken backend answers.
- `src/lib/chat.functions.ts` owns text requests, task instructions, web search, citation extraction, and CSV enrichment on the server.
- `src/lib/csv-analysis.ts` computes CSV results without asking the model to invent arithmetic.
- `src/components/chat-results.tsx` renders real source, chart, and code results inside the existing chat/history panel.
- `src/routes/index.tsx` preserves the voice-first page and shared conversation.

The current TanStack Start and Lovable AI Gateway architecture is retained. The archived Express, Firebase, Firestore, and Gemini backend was inspected as reference material but was not imported.

## Development

```sh
bun install
bun run dev
```

The server uses the Lovable-managed `LOVABLE_API_KEY`. Never put it in browser code or commit credentials.

## Checks

```sh
bun run test
oj typecheck -b --noEmit
```

The tests cover routing, attachment rules, task selection, source validation, code extraction, CSV arithmetic, malformed CSV handling, and chart bounds. Live microphone media and real provider responses still require browser/provider verification.

See `docs/archive-comparison.md` for the SUS-main.zip capability audit and integration decisions.
