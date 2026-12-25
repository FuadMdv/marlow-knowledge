import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { messageOf, post } from "./api";

/** Sends a question and opens the page of its answer. */
export function useAsk() {
  const router = useRouter();
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [isOpening, startOpening] = useTransition();
  const [error, setError] = useState("");
  const isAsking = isSending || isOpening;

  const ask = async (question: string) => {
    if (isAsking) return;
    setIsSending(true);
    setError("");
    try {
      const { id } = await post<{ id: string }>("ask", { question });
      setDraft("");
      startOpening(() => {
        router.push(`/ask/${id}`);
        router.refresh();
      });
    } catch (problem) {
      setError(messageOf(problem));
    } finally {
      setIsSending(false);
    }
  };
  return { draft, setDraft, ask, isAsking, error };
}

export const EXAMPLES = [
  "How much do I get per mile if I use my own car?",
  "What do I do after an accident with the van?",
  "How full can I fill a recovery cylinder?",
];
