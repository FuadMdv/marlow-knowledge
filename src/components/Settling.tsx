import { Check, Send } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { formatDate } from "@/lib/clock";
import type { Disagreement } from "@/server/views/disagreements";
import { messageOf, post } from "./api";
import { DecisionForm } from "./DecisionForm";
import styles from "./Settling.module.css";

/** An owner of one of the documents chooses the right side. Everybody else can ask the owners to. */
export function useSettling(item: Disagreement) {
  const router = useRouter();
  const [choice, setChoice] = useState("");
  const [isBusy, setIsBusy] = useState(false);
  const [error, setError] = useState("");

  const send = async (action: string, body?: unknown) => {
    setIsBusy(true);
    setError("");
    try {
      await post(`contradictions/${encodeURIComponent(item.id)}/${action}`, body);
      router.refresh();
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setIsBusy(false);
    }
  };

  return {
    choice, setChoice, isBusy, error,
    isDeciding: item.canDecide && item.status === "open",
    ask: () => send("ask-owners"),
    decide: (note: string) => send("ruling", { correctStatementId: choice, note }),
  };
}
type Settling = ReturnType<typeof useSettling>;

/** What the documents disagree about, who can settle it, and the button to do so. */
export function SettlingHead({ item, settling, isMain, children }: { item: Disagreement; settling: Settling; isMain?: boolean; children?: ReactNode }) {
  const { choice, isBusy, isDeciding, ask, decide } = settling;
  return (
    <header className={styles.head}>
      <div>
        <h2>{item.label}</h2>
        <p>{leadOf(item)}</p>
      </div>
      {children}
      {isDeciding && <DecisionForm hasChoice={!!choice} isBusy={isBusy} onDecide={decide} />}
      {item.status === "open" && !isDeciding && <AskOwner item={item} isBusy={isBusy} isMain={isMain} onAsk={ask} />}
    </header>
  );
}

function leadOf({ status, canDecide, ruling, scopeLabel, peopleWaiting, ownersToAsk }: Disagreement) {
  if (ruling) return `${ruling.by} decided on ${formatDate(ruling.at)}. ${ruling.note}`;
  const scope = scopeLabel ? `For ${scopeLabel}. ` : "";
  if (status === "open" && canDecide) {
    const waiting = peopleWaiting ? ` ${peopleWaiting} ${peopleWaiting === 1 ? "person waits" : "people wait"} for you.` : "";
    return `${scope}You own one of them, so choose the right one.${waiting}`;
  }
  if (!ownersToAsk.length) return `${scope}No owner can open both documents.`;
  return `${scope}${ownersToAsk.length > 1 ? "Both owners" : ownersToAsk[0]} can open both documents and decide.`;
}

function AskOwner({ item: { ownersToAsk, youAsked }, isBusy, isMain, onAsk }: { item: Disagreement; isBusy: boolean; isMain?: boolean; onAsk: () => void }) {
  if (!ownersToAsk.length) return null;
  const whom = ownersToAsk.length > 1 ? "both owners" : ownersToAsk[0];
  if (youAsked) return <p className={styles.asked} role="status"><Check size={18} strokeWidth={1.75} />You asked {whom}</p>;
  return <button className={isMain ? "button" : "quietButton"} disabled={isBusy} onClick={onAsk}><Send size={17} strokeWidth={1.75} />Ask {whom} which is right</button>;
}
