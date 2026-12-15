import { useState } from "react";
import { ArrowDownWideNarrow, Check, Copy, ExternalLink } from "lucide-react";
import type { ChatCapability, ChatSource, ChartData } from "@/lib/chat-task";
import { cn } from "@/lib/utils";

const CAPABILITY_LABELS: Record<ChatCapability, string> = {
  chat: "Conversation",
  research: "Research",
  vision: "Image understanding",
  documents: "Document analysis",
  dataAnalysis: "Data analysis",
  coding: "Coding",
  translation: "Translation",
  learning: "Learning",
  sustainability: "Sustainability",
};

export function ChatResultDetails({
  capability,
  sources,
  findings,
  chart,
  code,
  codeTitle,
}: {
  capability: ChatCapability;
  sources: ChatSource[];
  findings: string[];
  chart: ChartData | null;
  code: string | null;
  codeTitle: string | null;
}) {
  return (
    <div className="mt-3 space-y-3 border-t border-border/60 pt-3">
      <p className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {CAPABILITY_LABELS[capability]}
      </p>
      {findings.length > 0 && (
        <section aria-label="Computed CSV findings">
          <h4 className="mb-1 text-xs font-semibold">Computed from the CSV</h4>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            {findings.map((finding) => <li key={finding}>{finding}</li>)}
          </ul>
        </section>
      )}
      {chart && <CsvChart chart={chart} />}
      {code !== null && <CodeWorkspace code={code} title={codeTitle ?? "Code"} />}
      {sources.length > 0 && <ResearchSources sources={sources} />}
    </div>
  );
}

function ResearchSources({ sources }: { sources: ChatSource[] }) {
  return (
    <section aria-label="Research sources">
      <h4 className="mb-1 text-xs font-semibold">Sources</h4>
      <ul className="space-y-1.5">
        {sources.map((source) => (
          <li key={source.url}>
            <a
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex max-w-full items-start gap-1.5 text-xs text-primary underline decoration-primary/40 underline-offset-2"
            >
              <span className="min-w-0 break-words">{source.title}</span>
              <ExternalLink className="mt-0.5 size-3 shrink-0" />
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

function CodeWorkspace({ code, title }: { code: string; title: string }) {
  const [draft, setDraft] = useState(code);
  const [copyStatus, setCopyStatus] = useState("");

  async function copyCode() {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(draft);
      setCopyStatus("Copied");
    } catch {
      setCopyStatus("Copy unavailable");
    }
  }

  return (
    <section aria-label={title}>
      <div className="mb-1 flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold">{title}</h4>
        <button
          type="button"
          onClick={copyCode}
          className="inline-flex items-center gap-1 rounded-full border border-border px-2 py-1 text-[10px] hover:bg-accent"
        >
          {copyStatus === "Copied" ? <Check className="size-3" /> : <Copy className="size-3" />}
          Copy
        </button>
      </div>
      <textarea
        aria-label={`Editable ${title}`}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        rows={Math.min(16, Math.max(5, code.split("\n").length))}
        spellCheck={false}
        className="w-full resize-y rounded-lg border border-input bg-background p-3 font-mono text-xs text-foreground outline-hidden focus:ring-2 focus:ring-ring"
      />
      <span role="status" className="mt-1 block text-[10px] text-muted-foreground">{copyStatus}</span>
    </section>
  );
}

function CsvChart({ chart }: { chart: ChartData }) {
  const [sorted, setSorted] = useState(false);
  const originalRows = chart.labels.map((label, index) => ({ label, value: chart.values[index] ?? 0 }));
  const rows = sorted ? [...originalRows].sort((a, b) => b.value - a.value) : originalRows;
  const maxMagnitude = Math.max(...originalRows.map((row) => Math.abs(row.value)), 1);

  return (
    <section aria-label={chart.title} className="rounded-lg border border-border bg-background/40 p-3">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h4 className="text-xs font-semibold">{chart.title}</h4>
        <button
          type="button"
          onClick={() => setSorted((value) => !value)}
          className="inline-flex shrink-0 items-center gap-1 rounded-full border border-border px-2 py-1 text-[10px] hover:bg-accent"
        >
          <ArrowDownWideNarrow className="size-3" />
          {sorted ? "Original order" : "Sort by value"}
        </button>
      </div>
      <div className="space-y-2">
        {rows.map(({ label, value }, index) => (
          <div
            key={`${label}-${index}`}
            className="grid grid-cols-[minmax(3rem,0.8fr)_minmax(4rem,1.4fr)_auto] items-center gap-2 text-[10px]"
            aria-label={`${label}: ${value}`}
          >
            <span className="truncate text-muted-foreground" title={label}>{label}</span>
            <span className="h-2 overflow-hidden rounded-full bg-muted">
              <span
                className={cn("block h-full rounded-full", value < 0 ? "bg-destructive" : "bg-primary")}
                style={{ width: `${Math.abs(value) / maxMagnitude * 100}%` }}
              />
            </span>
            <span className="font-mono tabular-nums">{value.toLocaleString()}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
