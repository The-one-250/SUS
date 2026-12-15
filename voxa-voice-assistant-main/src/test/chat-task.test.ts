import { describe, expect, it } from "vitest";
import { extractCodeBlock, normalizeSource, selectChatCapability } from "@/lib/chat-task";

describe("chat task routing", () => {
  it("selects research for current-source requests", () => {
    expect(selectChatCapability("Find current research about rooftop solar.")).toBe("research");
  });

  it("uses attachments for vision, CSV analysis and documents", () => {
    expect(selectChatCapability("Describe this", [{ name: "photo.png", kind: "image" }])).toBe("vision");
    expect(selectChatCapability("Summarize", [{ name: "energy.csv", kind: "text" }])).toBe("dataAnalysis");
    expect(selectChatCapability("Summarize", [{ name: "report.pdf", kind: "file" }])).toBe("documents");
  });

  it("accepts only valid HTTPS research sources", () => {
    expect(normalizeSource("Verified source", "https://example.test/source")).toEqual({
      title: "Verified source",
      url: "https://example.test/source",
    });
    expect(normalizeSource("Unsafe", "javascript:alert(1)")).toBeNull();
  });

  it("extracts an editable code workspace from a fenced response", () => {
    expect(extractCodeBlock("Example:\n```js\nconsole.log('DIVE');\n```")).toEqual({
      code: "console.log('DIVE');",
      codeTitle: "js code",
    });
  });
});
