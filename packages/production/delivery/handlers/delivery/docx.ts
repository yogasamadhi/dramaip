import { buildDocx, type DocxParagraph } from "@dramaip/infra-docx";

export {
  buildDocx,
  DOCX_MIME,
  type DocxParagraph,
  type DocxStyle,
} from "@dramaip/infra-docx";

/**
 * A novel as a Word document: a title page with the synopsis, then each
 * chapter on its own page with its heading and paragraphs.
 */
export function novelDocx(input: {
  title: string;
  synopsis?: string;
  chapters: readonly { title: string; content: string }[];
}): Uint8Array {
  const paragraphs: DocxParagraph[] = [
    { text: input.title, style: "Title" },
    ...(input.synopsis?.trim()
      ? [{ text: input.synopsis.trim(), style: "Subtitle" as const }]
      : []),
  ];
  for (const chapter of input.chapters) {
    paragraphs.push({
      text: chapter.title,
      style: "Heading1",
      pageBreak: true,
    });
    for (const text of chapter.content
      .replace(/\r\n?/gu, "\n")
      .split(/\n+/u)
      .map((line) => line.trim())
      .filter(Boolean))
      paragraphs.push({ text: text.replace(/^#{1,6}\s+/u, "") });
  }
  return buildDocx(input.title, paragraphs);
}
