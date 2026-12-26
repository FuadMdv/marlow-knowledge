import { AskField } from "@/components/AskField";
import { FaceOff } from "@/components/FaceOff";
import { RecentQuestions } from "@/components/RecentQuestions";
import { formatLongDay } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { activityView } from "@/server/views/activity";
import { disagreementListView } from "@/server/views/disagreements";
import styles from "./home.module.css";

const RECENT = 5;

/** Ask the documents, settle what two of them say differently, and see what others asked. */
export default async function Home() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const [disagreements, { questions }] = await Promise.all([disagreementListView(marlow, person), activityView(marlow, person)]);
  const open = disagreements.filter(({ status }) => status === "open");

  return (
    <div className={styles.home}>
      <header>
        <h1>Good morning, {person.name.split(" ")[0]}</h1>
        <p>{formatLongDay(marlow.now())}</p>
      </header>
      <AskField />
      <FaceOff key={person.id} items={open} />
      {questions.length > 0 && <RecentQuestions rows={questions.slice(0, RECENT)} />}
    </div>
  );
}
