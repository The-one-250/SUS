import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, MicOff, PhoneOff, MessageSquare, X, Send, History, Globe, Paperclip, FileText } from "lucide-react";
import { useLiveVoice, type LiveEvent } from "@/hooks/use-live-voice";
import { sendChat } from "@/lib/chat.functions";
import { ATTACHMENT_ACCEPT, getAttachmentError, getAttachmentKind } from "@/lib/attachments";
import type { ChatCapability, ChatSource, ChartData } from "@/lib/chat-task";
import { ChatResultDetails } from "@/components/chat-results";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "DIVE — Talk to a global AI" },
      { name: "description", content: "DIVE is a voice-first artificial intelligence. Speak naturally, interrupt anytime, switch to chat whenever you like." },
      { property: "og:title", content: "DIVE — Talk to a global AI" },
      { property: "og:description", content: "Voice first. Chat whenever needed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const LANGS = [
  { code: "auto", label: "Auto-detect" },
  { code: "en", label: "English" },
  { code: "fr", label: "Français" },
  { code: "rw", label: "Kinyarwanda" },
  { code: "sw", label: "Kiswahili" },
  { code: "es", label: "Español" },
  { code: "de", label: "Deutsch" },
  { code: "pt", label: "Português" },
  { code: "ha", label: "Hausa" },
  { code: "hi", label: "हिन्दी" },
  { code: "ar", label: "العربية" },
  { code: "zh", label: "中文" },
];

type Attachment = { name: string; kind: "image" | "file" | "text"; data: string };
type Msg = {
  id: string;
  role: "user" | "assistant";
  text: string;
  via: "voice" | "text";
  files?: Attachment[];
  capability?: ChatCapability;
  sources?: ChatSource[];
  findings?: string[];
  chart?: ChartData | null;
  code?: string | null;
  codeTitle?: string | null;
};

function readFile(file: File): Promise<Attachment> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    const kind = getAttachmentKind(file);
    if (!kind) { reject(new Error("unsupported file")); return; }
    reader.onload = () => resolve({ name: file.name, kind, data: String(reader.result) });
    reader.onerror = () => reject(new Error("read failed"));
    if (kind === "text") reader.readAsText(file); else reader.readAsDataURL(file);
  });
}

function Index() {
  const [messages, setMessages] = useState<Msg[]>([]);
  const [lang, setLang] = useState("auto");
  const [panel, setPanel] = useState<"none" | "chat" | "history">("none");
  const [speaking, setSpeaking] = useState<"user" | "assistant" | null>(null);
  const [thinking, setThinking] = useState(false);
  const speakTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const onEvent = useCallback((event: LiveEvent) => {
    const role =
      event.type === "session.input_transcript.delta" ? "user"
      : event.type === "session.output_transcript.delta" ? "assistant"
      : null;
    if (event.type === "session.delegation.created") setThinking(true);
    if (event.type === "app.closed") { setThinking(false); setSpeaking(null); }
    if (!role || typeof event["delta"] !== "string") return;
    const delta = event["delta"];
    if (role === "assistant") setThinking(false);
    setSpeaking(role);
    clearTimeout(speakTimer.current);
    speakTimer.current = setTimeout(() => setSpeaking(null), 1200);
    setMessages((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && last.via === "voice")
        return [...prev.slice(0, -1), { ...last, text: last.text + delta }];
      return [...prev, { id: crypto.randomUUID(), role, text: delta, via: "voice" }];
    });
  }, []);

  const voice = useLiveVoice({ url: `/api/live?lang=${lang}`, onEvent });
  const idle = voice.status === "idle" || voice.status === "closed";
  const live = voice.status === "connected";

  const state = voice.status === "connecting" ? "Connecting…"
    : voice.status === "stopping" ? "Ending…"
    : !live ? "Tap to talk"
    : voice.muted ? "Muted"
    : thinking ? "Thinking…"
    : speaking === "assistant" ? "Speaking"
    : speaking === "user" ? "Listening…"
    : "Listening";

  const lastAssistant = [...messages].reverse().find((m) => m.role === "assistant");

  return (
    <main className="page-glow relative flex min-h-screen flex-col overflow-hidden font-sans text-foreground">
      <header className="flex items-center justify-between px-5 py-4 sm:px-8">
        <div className="flex items-center gap-2">
          <span className="orb-core size-6 rounded-full" />
          <span className="font-display text-xl font-semibold tracking-[0.3em]">DIVE</span>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 rounded-full border border-border bg-card/60 px-3 py-1.5 text-sm">
            <Globe className="size-4 text-muted-foreground" />
            <span className="sr-only">Language</span>
            <select
              aria-label="Language"
              value={lang}
              disabled={!idle}
              onChange={(e) => setLang(e.target.value)}
              className="bg-transparent outline-hidden [&>option]:bg-card"
            >
              {LANGS.map((l) => <option key={l.code} value={l.code}>{l.label}</option>)}
            </select>
          </label>
          <button
            aria-label="Conversation history"
            onClick={() => setPanel(panel === "history" ? "none" : "history")}
            className="rounded-full border border-border bg-card/60 p-2 transition-colors hover:bg-accent"
          >
            <History className="size-4" />
          </button>
        </div>
      </header>

      <section className="flex flex-1 flex-col items-center justify-center gap-8 px-6 pb-40">
        <button
          aria-label={idle ? "Start talking to DIVE" : "DIVE voice orb"}
          onClick={() => { if (idle) voice.start(); }}
          className="relative grid size-64 place-items-center rounded-full outline-hidden focus-visible:ring-3 focus-visible:ring-ring sm:size-80"
        >
          {live && !voice.muted && (
            <>
              <span className="motion-orb absolute inset-8 rounded-full border border-primary/40 [animation:orb-pulse_2.4s_ease-out_infinite]" />
              <span className="motion-orb absolute inset-8 rounded-full border border-primary-glow/40 [animation:orb-pulse_2.4s_ease-out_1.2s_infinite]" />
            </>
          )}
          <span className={cn("motion-orb orb-ring absolute inset-0 rounded-full opacity-70",
            thinking || voice.status === "connecting" ? "[animation:orb-spin_1.6s_linear_infinite]" : "[animation:orb-spin_12s_linear_infinite]")} />
          <span
            className={cn("motion-orb orb-core absolute inset-12 rounded-full transition-all duration-500",
              speaking === "assistant" ? "scale-110 [animation:orb-breathe_0.9s_ease-in-out_infinite]"
              : speaking === "user" ? "scale-105 [animation:orb-breathe_1.6s_ease-in-out_infinite]"
              : "[animation:orb-breathe_5s_ease-in-out_infinite]",
              idle && "opacity-80 saturate-50")}
          />
        </button>

        <div className="text-center" aria-live="polite">
          <p role="status" className="font-display text-2xl font-medium">{state}</p>
          {voice.error ? (
            <p role="alert" className="mt-2 max-w-md text-sm text-destructive">{voice.error}</p>
          ) : (
            <p className="mt-2 min-h-[3rem] max-w-xl text-balance text-muted-foreground">
              {idle && !lastAssistant ? "Ask anything — science, code, learning, ideas. Interrupt whenever you like."
                : lastAssistant?.text.slice(-220)}
            </p>
          )}
          {voice.playbackBlocked && (
            <button onClick={voice.resumePlayback} className="mt-3 rounded-full bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
              Play voice
            </button>
          )}
        </div>
      </section>

      <audio ref={voice.audioRef} className="hidden" />

      <nav className="fixed inset-x-0 bottom-0 flex items-center justify-center gap-5 pb-8">
        <button
          aria-label="Open chat"
          onClick={() => setPanel(panel === "chat" ? "none" : "chat")}
          className="grid size-14 place-items-center rounded-full border border-border bg-card/80 backdrop-blur-sm transition-colors hover:bg-accent"
        >
          <MessageSquare className="size-5" />
        </button>
        {idle ? (
          <button
            aria-label="Start voice"
            onClick={voice.start}
            className="grid size-20 place-items-center rounded-full bg-primary text-primary-foreground shadow-[0_0_40px_-5px_var(--primary)] transition-transform hover:scale-105"
          >
            <Mic className="size-8" />
          </button>
        ) : (
          <button
            aria-label={voice.muted ? "Unmute microphone" : "Mute microphone"}
            disabled={!live}
            onClick={() => voice.setMuted(!voice.muted)}
            className={cn("grid size-20 place-items-center rounded-full transition-transform hover:scale-105 disabled:opacity-60",
              voice.muted ? "bg-secondary text-foreground" : "bg-primary text-primary-foreground shadow-[0_0_40px_-5px_var(--primary)]")}
          >
            {voice.muted ? <MicOff className="size-8" /> : <Mic className="size-8" />}
          </button>
        )}
        <button
          aria-label="End voice"
          disabled={idle || voice.status === "stopping"}
          onClick={voice.stop}
          className="grid size-14 place-items-center rounded-full border border-border bg-card/80 text-destructive backdrop-blur-sm transition-colors hover:bg-accent disabled:opacity-40"
        >
          <PhoneOff className="size-5" />
        </button>
      </nav>

      {panel !== "none" && (
        <SidePanel
          mode={panel}
          lang={LANGS.find((l) => l.code === lang)?.label ?? "auto"}
          langCode={lang}
          messages={messages}
          setMessages={setMessages}
          onClose={() => setPanel("none")}
        />
      )}
    </main>
  );
}

function SidePanel({ mode, lang, langCode, messages, setMessages, onClose }: {
  mode: "chat" | "history";
  lang: string;
  langCode: string;
  messages: Msg[];
  setMessages: React.Dispatch<React.SetStateAction<Msg[]>>;
  onClose: () => void;
}) {
  const [text, setText] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const [files, setFiles] = useState<Attachment[]>([]);
  const fileInput = useRef<HTMLInputElement>(null);

  async function addFiles(list: FileList | null) {
    if (!list) return;
    setErr(null);
    const picked = Array.from(list).slice(0, 4 - files.length);
    const invalid = picked.map(getAttachmentError).find(Boolean);
    if (invalid) { setErr(invalid); return; }
    try {
      const read = await Promise.all(picked.map(readFile));
      setFiles((p) => [...p, ...read].slice(0, 4));
    } catch { setErr("That file couldn't be read."); }
    if (fileInput.current) fileInput.current.value = "";
  }
  const chat = useServerFn(sendChat);
  const end = useRef<HTMLDivElement>(null);
  const mutation = useMutation({ mutationFn: chat });

  useEffect(() => { end.current?.scrollIntoView({ block: "end" }); }, [messages.length, mutation.isPending]);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const q = text.trim();
    if ((!q && !files.length) || mutation.isPending) return;
    const sent = files;
    const next: Msg[] = [...messages, { id: crypto.randomUUID(), role: "user", text: q, via: "text", ...(sent.length ? { files: sent } : {}) }];
    setFiles([]);
    setMessages(next);
    setText("");
    setErr(null);
    mutation.mutate(
      { data: { language: langCode === "auto" ? "auto" : lang, messages: next.slice(-30).filter((m) => m.text.trim() || m.files?.length).map(({ role, text, files: f }) => ({ role, text: text.slice(0, 8000), ...(f ? { files: f } : {}) })) } },
      {
        onSuccess: (r) => {
          if (r.error || !r.text) { setErr(r.error ?? "No answer."); setText(q); setFiles(sent); return; }
          setMessages((p) => [...p, {
            id: crypto.randomUUID(),
            role: "assistant",
            text: r.text,
            via: "text",
            capability: r.capability,
            sources: r.sources,
            findings: r.findings,
            chart: r.chart,
            code: r.code,
            codeTitle: r.codeTitle,
          }]);
        },
        onError: () => { setErr("DIVE couldn't answer right now."); setText(q); setFiles(sent); },
      },
    );
  }

  return (
    <aside className="fixed inset-y-0 right-0 z-20 flex w-full max-w-md flex-col border-l border-border bg-card/95 backdrop-blur-md">
      <div className="flex items-center justify-between border-b border-border px-5 py-4">
        <h2 className="font-display text-lg font-semibold">{mode === "chat" ? "Chat with DIVE" : "Conversation history"}</h2>
        <button aria-label="Close panel" onClick={onClose} className="rounded-full p-2 hover:bg-accent"><X className="size-4" /></button>
      </div>
      <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
        {messages.length === 0 && <p className="text-sm text-muted-foreground">Nothing here yet. Talk or type to begin.</p>}
        {messages.map((m) => (
          <div key={m.id} className={cn("max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-2.5 text-sm",
            m.role === "user" ? "ml-auto bg-primary text-primary-foreground" : "bg-secondary")}>
            {m.files?.map((f, i) => f.kind === "image"
              ? <img key={i} src={f.data} alt={f.name} className="mb-2 max-h-48 rounded-lg" />
              : <span key={i} className="mb-2 flex items-center gap-1.5 rounded-lg bg-background/30 px-2 py-1 text-xs"><FileText className="size-3.5 shrink-0" /><span className="truncate">{f.name}</span></span>)}
            {m.text}
            {m.role === "assistant" && m.capability && (
              <ChatResultDetails
                capability={m.capability}
                sources={m.sources ?? []}
                findings={m.findings ?? []}
                chart={m.chart ?? null}
                code={m.code ?? null}
                codeTitle={m.codeTitle ?? null}
              />
            )}
            <span className="mt-1 block text-[10px] uppercase tracking-wider opacity-60">{m.via}</span>
          </div>
        ))}
        {mutation.isPending && <div className="w-fit rounded-2xl bg-secondary px-4 py-2.5 text-sm text-muted-foreground">DIVE is thinking…</div>}
        {err && <p role="alert" className="text-sm text-destructive">{err}</p>}
        <div ref={end} />
      </div>
      {mode === "chat" && (
        <form onSubmit={submit} className="border-t border-border p-4">
          {files.length > 0 && (
            <ul className="mb-2 flex flex-wrap gap-2">
              {files.map((f, i) => (
                <li key={i} className="flex max-w-[12rem] items-center gap-1.5 rounded-full bg-secondary px-3 py-1 text-xs">
                  {f.kind === "image" ? <img src={f.data} alt="" className="size-5 rounded object-cover" /> : <FileText className="size-3.5 shrink-0" />}
                  <span className="min-w-0 truncate">{f.name}</span>
                  <button type="button" aria-label={`Remove ${f.name}`} onClick={() => setFiles((p) => p.filter((_, j) => j !== i))}><X className="size-3" /></button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex gap-2">
          <input ref={fileInput} type="file" multiple hidden aria-label="Upload files"
            accept={ATTACHMENT_ACCEPT}
            onChange={(e) => void addFiles(e.target.files)} />
          <button type="button" aria-label="Attach files" disabled={files.length >= 4} onClick={() => fileInput.current?.click()}
            className="grid size-10 shrink-0 place-items-center rounded-full border border-border hover:bg-accent disabled:opacity-50">
            <Paperclip className="size-4" />
          </button>
          <input
            aria-label="Message"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a message…"
            className="min-w-0 flex-1 rounded-full border border-input bg-background px-4 py-2.5 text-sm outline-hidden focus:ring-2 focus:ring-ring"
          />
          <button aria-label="Send" disabled={mutation.isPending || (!text.trim() && !files.length)} className="grid size-10 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground disabled:opacity-50">
            <Send className="size-4" />
          </button>
          </div>
        </form>
      )}
    </aside>
  );
}
