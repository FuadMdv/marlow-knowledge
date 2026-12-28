import { Complaints } from "@/components/Complaints";
import { UnansweredDesk } from "@/components/UnansweredDesk";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { complaintListView } from "@/server/views/complaints";
import { documentListView, searchView } from "@/server/views/documents";
import { visibleGaps } from "@/server/views/gaps";

/** What should be written down next? */
export default async function Unanswered() {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const gaps = await visibleGaps(marlow, person);
  const items = await Promise.all(gaps.map(async (gap) => ({ ...gap, closest: (await searchView(marlow, person, gap.question)).hits[0] ?? null })));
  const documents = (await documentListView(marlow, person)).map(({ id, title }) => ({ id, title })).sort((a, b) => a.title.localeCompare(b.title));
  const open = gaps.filter(({ status }) => status === "open");
  const complaints = await complaintListView(marlow, person);

  return (
    <>
      <header className="pageHead">
        <div>
          <h1>Without an answer</h1>
          <p>
            {open.length
              ? `${open.length === 1 ? "1 question" : `${open.length} questions`}, asked ${open.reduce((sum, { timesAsked }) => sum + timesAsked, 0)} times in vain`
              : "Nothing waits for you. When a question close to your documents has no answer, it comes here."}
          </p>
        </div>
      </header>
      <div className="stack">
        {items.length > 0 && <UnansweredDesk key={person.id} items={items} documents={documents} />}
        {complaints.length > 0 && <Complaints items={complaints} />}
      </div>
    </>
  );
}
