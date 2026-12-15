import type { AttachmentKind } from "@/lib/attachments";

export type ChatCapability =
  | "chat"
  | "research"
  | "vision"
  | "documents"
  | "dataAnalysis"
  | "coding"
  | "translation"
  | "learning"
  | "sustainability";

export type ChatSource = { title: string; url: string };
export type ChartData = { title: string; labels: string[]; values: number[] };

const intents: Array<{ capability: ChatCapability; pattern: RegExp }> = [
  {
    capability: "research",
    pattern: /\b(research|sources?|citations?|latest|current|news|studies|evidence|look up|search for)\b/i,
  },
  {
    capability: "coding",
    pattern: /\b(code|coding|program|programming|debug|software|function|script|developer|compile)\b/i,
  },
  {
    capability: "translation",
    pattern: /\b(translate|translation|in (french|arabic|swahili|kinyarwanda|spanish|portuguese|hausa|chinese|hindi))\b/i,
  },
  {
    capability: "learning",
    pattern: /\b(teach me|lesson|learn|explain like|tutorial|practice|quiz|exercise)\b/i,
  },
  {
    capability: "sustainability",
    pattern: /\b(sustainab|climate|renewable|recycl|biodiversity|conservation|emissions|ecosystem|environment|solar energy|wind energy)\b/i,
  },
  {
    capability: "dataAnalysis",
    pattern: /\b(analy[sz]e|analysis|chart|graph|statistics|dataset|spreadsheet|calculate|trend|compare these numbers)\b/i,
  },
];

export function selectChatCapability(
  message: string,
  files: ReadonlyArray<{ name: string; kind: AttachmentKind }> = [],
): ChatCapability {
  if (files.some((file) => file.kind === "image")) return "vision";
  if (files.some((file) => file.kind === "text" && /\.csv$/i.test(file.name))) return "dataAnalysis";
  if (files.length) return "documents";
  return intents.find((intent) => intent.pattern.test(message))?.capability ?? "chat";
}

export function capabilityInstructions(capability: ChatCapability): string {
  const instructions: Record<ChatCapability, string> = {
    chat: "Answer the user's request clearly and honestly.",
    research:
      "Use web search when current information or sources are needed. Do not invent sources; cite only sources returned by the search tool.",
    vision:
      "Analyze only attached images. Describe uncertainty and do not claim details that are not visible.",
    documents:
      "Use supplied document content only. Distinguish document facts from inference and do not claim to have edited or saved files.",
    dataAnalysis:
      "Base analysis only on supplied data and the deterministic CSV calculations provided. Explain assumptions and calculations; do not claim to have executed code.",
    coding:
      "Provide clear code and engineering explanations. Do not claim that code was executed or tested unless it actually was.",
    translation: "Translate or answer in the language requested by the user.",
    learning: "Teach in clear steps and adapt the explanation to the user's level.",
    sustainability: "Prioritize practical, evidence-aware sustainability and environmental solutions.",
  };
  return instructions[capability];
}

export function normalizeSource(title: string, url: string): ChatSource | null {
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return null;
    return { title: title.trim() || parsed.hostname, url: parsed.href };
  } catch {
    return null;
  }
}

export function extractCodeBlock(text: string): { code: string; codeTitle: string } | null {
  const match = text.match(/```([A-Za-z0-9+#._-]*)\s*\n([\s\S]*?)\n?```/);
  if (!match) return null;
  return {
    code: match[2] ?? "",
    codeTitle: match[1] ? `${match[1]} code` : "Code",
  };
}
