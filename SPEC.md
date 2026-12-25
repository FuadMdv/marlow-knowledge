# Marlow: specification

**For:** about 300 staff of a commercial HVAC service company. **Goal:** a checked answer in one place, without showing anyone
a document they could not open themselves.

| Who | Can |
| --- | --- |
| Everyone | ask, search, open their documents, see contradictions between them, ask the owners about one, rate their own answers |
| Document owner | mark which side of a contradiction is right, close unanswered questions, read complaints about their documents |
| Knowledge manager | run syncs, see quality results, and other people's questions when every document behind them is open to this person. **No extra right to read** |

## Rules that must hold

1. Filtering happens before search. The model never receives a closed passage.
2. A closed document and a missing one get the same answer.
3. No claim without a quote that code has found in the text.
4. Marlow never decides which document is right.
5. A decision covers the sentences it was made on. A new or changed one opens the question again.
6. The cursor is saved only after a full success. Running a sync twice changes nothing.
7. Text the model did not write today is labeled: `live`, `saved` or `none`.

## Decisions worth knowing

- **Rights are asked for every document in every run.** No source is known to report all changes of rights. The price is at
  least one request per document and run.
- **A contradiction exists per reader.** It is computed from what they may open. Someone who sees one side sees nothing.
- **The sync log counts closed documents without naming them.** The knowledge manager must know that something changed.
- **Unanswered questions carry no names.** The knowledge manager sees one only if they may open the document closest to it,
  because the words of a question can describe a closed document. The same goes for complaints.
- **Askers appear as teams,** such as "Field technicians". Nobody should fear to ask.
- **Only an owner who can open all sides is asked,** otherwise the request would reveal a closed document.
- **A page's date is kept per chunk,** so an edit in one section does not make the other sections look newer.
