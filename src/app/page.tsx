import { AskField } from "@/components/AskField";
import { FaceOff } from "@/components/FaceOff";
import { formatLongDay } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { disagreementListView } from "@/server/views/disagreements";
import styles from "./home.module.css";

/** Ask the documents, or settle what two of them say differently. */
export default async function Home() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const open = (await disagreementListView(marlow, person)).filter(({ status }) => status === "open");

  return (
    <div className={styles.home}>
      <header>
        <h1>Good morning, {person.name.split(" ")[0]}</h1>
        <p>{formatLongDay(marlow.now())}</p>
      </header>
      <AskField />
      <FaceOff key={person.id} items={open} />
    </div>
  );
}
