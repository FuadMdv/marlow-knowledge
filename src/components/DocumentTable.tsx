import Link from "next/link";
import { formatDate } from "@/lib/clock";
import type { DocumentUse } from "@/server/views/documents";
import { Meter } from "./Meter";
import { SOURCE_ICON } from "./sources";

type Listed = DocumentUse & { /** Why someone should read it again. */ reason?: string | null };

/** Documents with their owner, or with what is wrong with them. The bar shows how many answers lean on each one. */
export function DocumentTable({ documents, most }: { documents: Listed[]; most?: number }) {
  const largest = most ?? Math.max(...documents.map(({ answerCount }) => answerCount));
  const hasReasons = documents.some(({ reason }) => reason);
  return (
    <table className="table">
      <thead><tr><th>Name</th><th>{hasReasons ? "Why" : "Owner"}</th><th>Changed</th><th>Answers from it</th></tr></thead>
      <tbody>
        {documents.map(({ id, title, source, ownerName, updatedAt, answerCount, reason }) => {
          const Icon = SOURCE_ICON[source];
          return (
            <tr key={id}>
              <td><span><i className="iconTile"><Icon size={17} strokeWidth={1.75} /></i><Link href={`/documents/${id}`}>{title}</Link></span></td>
              <td>{reason ?? ownerName}</td>
              <td>{formatDate(updatedAt)}</td>
              <td><Meter value={answerCount} most={largest} /></td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
