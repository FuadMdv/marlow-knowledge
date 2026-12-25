import { formatDate } from "./clock";
import { shortHash } from "./hash";
import { looksLikeInjection } from "./injection";
import type { Chunk, DocumentBody, Message } from "./types";

/** About 200 words: long enough to answer a question, short enough that a quote is easy to check. */
const MAX_LENGTH = 1100;

type Piece = { heading: string; text: string; writtenAt?: string };

/** Splits a page at its headings. Each piece remembers the headings above it. */
function pagePieces(markdown: string): Piece[] {
  const pieces: Piece[] = [];
  const path: string[] = [];
  let lines: string[] = [];
  const close = () => {
    const text = lines.join("\n").trim();
    if (text) pieces.push(...splitLong(text).map((part) => ({ heading: path.filter(Boolean).join(" > "), text: part })));
    lines = [];
  };
  for (const line of markdown.split("\n")) {
    const heading = /^(#{1,4})\s+(.+)$/.exec(line);
    if (!heading) lines.push(line);
    else {
      close();
      const level = heading[1].length - 1;
      path.length = level;
      path[level] = heading[2].trim();
    }
  }
  close();
  return pieces;
}

/** Splits long text between paragraphs, and long tables between rows with the header row repeated. */
function splitLong(text: string): string[] {
  if (text.length <= MAX_LENGTH) return [text];
  const parts: string[] = [];
  let current = "";
  for (const block of text.split(/\n\s*\n/).flatMap(splitBlock)) {
    if (current && current.length + block.length > MAX_LENGTH) {
      parts.push(current);
      current = "";
    }
    current = current ? `${current}\n\n${block}` : block;
  }
  if (current) parts.push(current);
  return parts;
}

function splitBlock(block: string): string[] {
  if (block.length <= MAX_LENGTH) return [block];
  const lines = block.split("\n");
  const header = /^\|[\s:|-]+\|$/.test(lines[1] ?? "") ? lines.splice(0, 2) : [];
  const parts: string[][] = [];
  for (const line of lines) {
    const last = parts.at(-1);
    if (last && [...header, ...last, line].join("\n").length <= MAX_LENGTH) last.push(line);
    else parts.push([line]);
  }
  return parts.map((part) => [...header, ...part].join("\n"));
}

/** Keeps neighboring messages together, because an answer in a thread makes no sense without the question. */
function threadPieces(messages: Message[]): Piece[] {
  const parts: Message[][] = [];
  for (const message of messages) {
    const last = parts.at(-1);
    if (last && last.reduce((sum, { text }) => sum + text.length, message.text.length) <= MAX_LENGTH) last.push(message);
    else parts.push([message]);
  }
  return parts.map((part) => ({
    heading: formatDate(part[0].at),
    text: part.map(({ author, text }) => `${author}: ${text}`).join("\n"),
    writtenAt: part[0].at,
  }));
}

export function chunkDocument(documentId: string, { body, updatedAt }: { body: DocumentBody; updatedAt: string }): Chunk[] {
  const pieces = body.kind === "page" ? pagePieces(body.markdown) : threadPieces(body.messages);
  const seen = new Map<string, number>();
  return pieces.map(({ heading, text, writtenAt = updatedAt }) => {
    const key = shortHash(`${heading}\n${text}`);
    const repeat = seen.get(key) ?? 0;
    seen.set(key, repeat + 1);
    const id = `${documentId}#${key}${repeat ? `-${repeat}` : ""}`;
    return { id, documentId, heading, text, kind: body.kind, writtenAt, isSuspicious: looksLikeInjection(text), embedding: null };
  });
}
