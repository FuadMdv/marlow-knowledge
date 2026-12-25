import { AskField } from "@/components/AskField";
import { FaceOff } from "@/components/FaceOff";
import { QuestionsChart } from "@/components/QuestionsChart";
import { formatLongDay } from "@/lib/clock";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { activityView } from "@/server/views/activity";
import { disagreementListView } from "@/server/views/disagreements";
import styles from "./home.module.css";

/** The morning question of the person who runs the knowledge base: which documents are wrong, and do people get answers? */
export default async function Home() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const { days, questionCount, answeredCount } = await activityView(marlow, person);
  const open = (await disagreementListView(marlow, person)).filter(({ status }) => status === "open");

  return (
    <div className={styles.home}>
      <header className="pageHead">
        <div>
          <h1>Good morning, {person.name.split(" ")[0]}</h1>
          <p>{formatLongDay(marlow.now())}</p>
        </div>
        <AskField />
      </header>
      <FaceOff key={person.id} items={open} />
      <QuestionsChart days={days} questionCount={questionCount} answeredCount={answeredCount} />
    </div>
  );
}
