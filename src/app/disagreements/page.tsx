import { Pair } from "@/components/FaceOff";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { agreedFactsView, disagreementListView } from "@/server/views/disagreements";
import styles from "./disagreements.module.css";

/** Which facts do the documents state differently, and since when? */
export default async function Disagreements() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const items = await disagreementListView(marlow, person);
  const agreed = await agreedFactsView(marlow, person);
  const open = items.filter(({ status }) => status === "open");
  const decided = items.filter(({ status }) => status !== "open");

  return (
    <>
      <header className="pageHead">
        <div>
          <h1>Disagreements</h1>
          <p>{open.length} of {items.length + agreed.length} facts differ between your documents</p>
        </div>
      </header>
      <div className={styles.items}>
        {open.map((item, index) => <Pair key={`${person.id}-${item.id}`} item={item} isMain={index === 0} showsAll />)}
        {decided.length > 0 && (
          <details className={styles.decided}>
            <summary>Show {decided.length} decided</summary>
            <div className={styles.items}>{decided.map((item) => <Pair key={`${person.id}-${item.id}`} item={item} showsAll />)}</div>
          </details>
        )}
        {agreed.length > 0 && (
          <section className="card">
            <header className="cardHead"><h2>{agreed.length} facts are the same everywhere</h2></header>
            <ul className={styles.agreed}>
              {agreed.map(({ id, label, scopeLabel, valueText }) => <li key={id}><span>{label}{scopeLabel && `, ${scopeLabel}`}</span><strong>{valueText}</strong></li>)}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
