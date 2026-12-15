import { describe, expect, it } from "vitest";
import { getAttachmentError, getAttachmentKind, MAX_ATTACHMENT_BYTES, MAX_CSV_BYTES } from "@/lib/attachments";

describe("attachment policy", () => {
  it("supports images, PDFs, text and CSV files", () => {
    expect(getAttachmentKind({ name: "photo.png", type: "image/png" })).toBe("image");
    expect(getAttachmentKind({ name: "report.pdf", type: "application/pdf" })).toBe("file");
    expect(getAttachmentKind({ name: "energy.csv", type: "text/csv" })).toBe("text");
  });

  it("rejects Office formats instead of pretending to analyze them", () => {
    expect(
      getAttachmentError({
        name: "notes.docx",
        type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        size: 1000,
      }),
    ).toContain("not supported yet");
  });

  it("enforces the 10 MB attachment and 256 KiB CSV analysis limits", () => {
    expect(getAttachmentError({ name: "large.pdf", type: "application/pdf", size: MAX_ATTACHMENT_BYTES + 1 })).toContain("10 MB");
    expect(getAttachmentError({ name: "large.csv", type: "text/csv", size: MAX_CSV_BYTES + 1 })).toContain("256 KiB");
  });
});
