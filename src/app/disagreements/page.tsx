import { DisagreementLedger } from "@/components/DisagreementLedger";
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
        {open.map((item, index) => <DisagreementLedger key={`${person.id}-${item.id}`} item={item} isMain={index === 0} />)}
      </div>
      {decided.length > 0 && (
        <details className={styles.more}>
          <summary>Show {decided.length} decided</summary>
          <div className={styles.items}>
            {decided.map((item) => <DisagreementLedger key={`${person.id}-${item.id}`} item={item} />)}
          </div>
        </details>
      )}
      {agreed.length > 0 && (
        <details className={styles.more} open={!items.length}>
          <summary>Show the {agreed.length} that agree</summary>
          <ul>
            {agreed.map(({ id, label, scopeLabel, valueText }) => <li key={id}>{label}{scopeLabel && `, ${scopeLabel}`}<strong>{valueText}</strong></li>)}
          </ul>
        </details>
      )}
    </>
  );
}
