import { AskField } from "@/components/AskField";
import { FaceOff } from "@/components/FaceOff";
import { formatLongDay } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { disagreementListView } from "@/server/views/disagreements";
import styles from "./home.module.css";

/** What the documents get wrong today, with small numbers as words. */
function headline(count: number) {
  if (count === 0) return "All documents agree today";
  const number = ["One rule has", "Two rules have", "Three rules have"][count - 1] ?? `${count} rules have`;
  return `${number} two answers`;
}

/** Ask the documents, and settle what two of them say differently. */
export default async function Home() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const disagreements = await disagreementListView(marlow, person);
  const open = disagreements.filter(({ status }) => status === "open");

  return (
    <div className={styles.home}>
      <header>
        <h1>{headline(open.length)}</h1>
        <p>{formatLongDay(marlow.now())}</p>
      </header>
      <AskField />
      <FaceOff key={person.id} items={open} />
    </div>
  );
}
