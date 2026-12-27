import Link from "next/link";
import { formatDate } from "@/lib/clock";
import type { DocumentUse } from "@/server/views/documents";
import styles from "./DocumentTable.module.css";
import { SOURCE_ICON } from "./sources";

/** The documents answers use most. A bar shows how many answers each one gave next to the first. */
export function DocumentTable({ documents }: { documents: DocumentUse[] }) {
  const most = Math.max(1, ...documents.map(({ answerCount }) => answerCount));
  return (
    <table className={styles.table}>
      <thead><tr><th>Name</th><th>Owner</th><th>Changed</th><th>Answers from it</th></tr></thead>
      <tbody>
        {documents.map(({ id, title, source, ownerName, updatedAt, answerCount }) => {
          const Icon = SOURCE_ICON[source];
          return (
            <tr key={id}>
              <td><i><Icon size={17} strokeWidth={1.75} /></i><Link href={`/documents/${id}`}>{title}</Link></td>
              <td>{ownerName}</td>
              <td>{formatDate(updatedAt)}</td>
              <td><b>{answerCount}</b><span><i style={{ width: `${(answerCount / most) * 100}%` }} /></span></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
