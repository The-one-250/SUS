export type AttachmentKind = "image" | "file" | "text";

export const MAX_ATTACHMENT_BYTES = 10 * 1024 * 1024;
export const MAX_CSV_BYTES = 256 * 1024;

const TEXT_EXT = /\.(txt|md|csv|json|tsv|xml|html|js|ts|tsx|py|java|c|cpp|css|log)$/i;
const IMAGE_EXT = /\.(png|jpe?g|webp|gif)$/i;

export const ATTACHMENT_ACCEPT =
  "image/*,.pdf,.txt,.md,.csv,.json,.tsv,.xml,.html,.js,.ts,.tsx,.py,.java,.c,.cpp,.css,.log";

type FileLike = { name: string; size: number; type: string };

export function getAttachmentKind(file: Pick<FileLike, "name" | "type">): AttachmentKind | null {
  if (file.type.startsWith("image/") || IMAGE_EXT.test(file.name)) return "image";
  if (file.type === "application/pdf" || /\.pdf$/i.test(file.name)) return "file";
  if (file.type.startsWith("text/") || TEXT_EXT.test(file.name)) return "text";
  return null;
}

export function getAttachmentError(file: FileLike): string | null {
  if (file.size > MAX_ATTACHMENT_BYTES) return `"${file.name}" is larger than 10 MB.`;
  if (/\.csv$/i.test(file.name) && file.size > MAX_CSV_BYTES)
    return `"${file.name}" is larger than the 256 KiB CSV analysis limit.`;
  if (!getAttachmentKind(file))
    return `"${file.name}" is not supported yet. Choose an image, PDF, text, CSV, or supported code file.`;
  return null;
}
