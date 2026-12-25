import { Files } from "lucide-react";
import type { AnswerView } from "@/server/views/answers";
import type { PassageView } from "@/server/views/documents";
import styles from "./SearchedDocuments.module.css";
import { SOURCE_ICON } from "./sources";

type Props = { answer: AnswerView; selected: PassageView | null; onSelect?: (passage: PassageView) => void };

/** What was read on the way to the answer, and the documents that came close without being quoted. */
export function SearchedDocuments({ answer: { searched, passages, claims }, selected, onSelect }: Props) {
  const quotedCount = searched.filter(({ use }) => use === "quoted").length;
  // A document that is quoted anyway is not offered again, and any other only once.
  const closeIds = new Set(searched.filter(({ use }) => use === "found").map(({ id }) => id));
  const close = passages.filter(({ document }, index) => closeIds.has(document.id) && passages.findIndex((other) => other.document.id === document.id) === index);
  return (
    <section className={styles.searched} data-wide={!claims.length}>
      <h2><Files size={18} strokeWidth={1.75} />{searched.length} documents searched, {quotedCount || "none"} quoted</h2>
      {claims.length > 0 && close.length > 0 && (
        <>
          <p>Close, not quoted</p>
          <ul>
            {close.map((passage) => {
              const Icon = SOURCE_ICON[passage.document.source];
              return (
                <li key={passage.chunkId}>
                  <button aria-pressed={passage.chunkId === selected?.chunkId} onClick={() => onSelect?.(passage)}><Icon size={16} strokeWidth={1.75} />{passage.document.title}</button>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </section>
  );
}
