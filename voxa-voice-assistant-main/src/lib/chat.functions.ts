import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { ResponsesResponse } from "@lovable.dev/ai-gateway";
import { analyzeCsv, CsvAnalysisError } from "@/lib/csv-analysis";
import {
  capabilityInstructions,
  extractCodeBlock,
  normalizeSource,
  selectChatCapability,
  type ChatCapability,
  type ChatSource,
  type ChartData,
} from "@/lib/chat-task";

const schema = z.object({
  language: z.string().max(40),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        text: z.string().max(8000),
        files: z
          .array(
            z.object({
              name: z.string().max(200),
              kind: z.enum(["image", "file", "text"]),
              data: z.string().max(14_000_000),
            }),
          )
          .max(4)
          .optional(),
      }),
    )
    .min(1)
    .max(40),
});

function failure(error: string) {
  return {
    text: "",
    error,
    capability: "chat" as ChatCapability,
    sources: [] as ChatSource[],
    findings: [] as string[],
    chart: null as ChartData | null,
    code: null as string | null,
    codeTitle: null as string | null,
  };
}

export const sendChat = createServerFn({ method: "POST" })
  .validator((d) => schema.parse(d))
  .handler(async ({ data }) => {
    const { streamResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    const latestUser = [...data.messages].reverse().find((message) => message.role === "user");
    if (!latestUser) return failure("Add a question before sending.");
    const files = latestUser.files ?? [];
    const unsupported = files.find((file) => file.kind === "file" && !/\.pdf$/i.test(file.name));
    if (unsupported)
      return failure(`"${unsupported.name}" is not supported yet. Choose an image, PDF, text, or CSV file.`);

    const capability = selectChatCapability(latestUser.text, files);
    const csvFile = files.find((file) => file.kind === "text" && /\.csv$/i.test(file.name));
    let csvAnalysis: ReturnType<typeof analyzeCsv> | null = null;
    if (csvFile) {
      try {
        csvAnalysis = analyzeCsv(csvFile.data);
      } catch (error) {
        if (error instanceof CsvAnalysisError) return failure(`${csvFile.name}: ${error.message}`);
        throw error;
      }
    }

    try {
      const stream = await streamResponse({
        model: "openai/gpt-6.1-sol",
        instructions:
          "You are DIVE, a global artificial intelligence system: calm, precise and warm. " +
          "Help with any topic: science, engineering, coding, education, research, creativity, data and productivity. " +
          `Reply in ${data.language === "auto" ? "the language the user writes in" : data.language}. Be concise; use markdown sparingly. When files or images are attached, read them carefully and answer from their content. ` +
          "Never invent facts, sources, capabilities or completed actions. " +
          capabilityInstructions(capability),
        input: data.messages.map((message) => {
          const computedContext =
            message === latestUser && csvAnalysis
              ? `\n\nDeterministic calculations from the complete attached CSV:\n${csvAnalysis.findings.join("\n")}`
              : "";
          return message.role === "user"
            ? {
                role: "user" as const,
                content: [
                  ...(message.files ?? []).map((file) =>
                    file.kind === "image"
                      ? { type: "input_image" as const, image_url: file.data, detail: "auto" as const }
                      : file.kind === "text"
                        ? { type: "input_text" as const, text: `File "${file.name}":\n${file.data.slice(0, 200_000)}` }
                        : { type: "input_file" as const, filename: file.name, file_data: file.data },
                  ),
                  {
                    type: "input_text" as const,
                    text: `${message.text || "Describe and summarize the attached file(s)."}${computedContext}`,
                  },
                ],
              }
            : {
                role: "assistant" as const,
                content: [{ type: "output_text" as const, text: message.text }],
              };
        }),
        ...(capability === "research" ? { tools: [{ type: "web_search" as const }] } : {}),
      });

      let response: ResponsesResponse | undefined;
      let incomplete = false;
      for await (const event of stream) {
        if (event.type === "response.completed") response = event.response;
        if (event.type === "response.incomplete") incomplete = true;
      }
      if (incomplete || !response || response.status !== "completed")
        return failure("DIVE couldn't finish that answer. Please try again.");

      const text = response.output
        .flatMap((item) =>
          item.type === "message"
            ? item.content.flatMap((part) => (part.type === "output_text" ? [part.text] : []))
            : [],
        )
        .join("\n")
        .trim();
      if (!text) return failure("DIVE returned an empty answer. Please try again.");

      const sources = new Map<string, ChatSource>();
      for (const item of response.output) {
        if (item.type !== "message") continue;
        for (const part of item.content) {
          if (part.type !== "output_text") continue;
          for (const annotation of part.annotations) {
            if (annotation.type !== "url_citation") continue;
            const source = normalizeSource(annotation.title, annotation.url);
            if (source) sources.set(source.url, source);
          }
        }
      }
      const usedWebSearch = response.output.some((item) => item.type === "web_search_call");
      const code = extractCodeBlock(text);
      return {
        text,
        error: null as string | null,
        capability: (usedWebSearch ? "research" : capability) as ChatCapability,
        sources: [...sources.values()],
        findings: csvAnalysis?.findings ?? [],
        chart: csvAnalysis?.chart ?? null,
        code: code?.code ?? null,
        codeTitle: code?.codeTitle ?? null,
      };
    } catch (error) {
      console.error(error);
      if (error instanceof GatewayError && error.httpStatus === 402)
        return failure("AI credits are exhausted.");
      if (error instanceof GatewayError && error.httpStatus === 429)
        return failure("DIVE is busy. Try again in a moment.");
      return failure("DIVE couldn't answer right now.");
    }
  });
