# Marlow: answers from the company's own documents

[![Checks](https://github.com/FuadMdv/marlow-knowledge/actions/workflows/checks.yml/badge.svg)](https://github.com/FuadMdv/marlow-knowledge/actions/workflows/checks.yml)

Pellworth Mechanical repairs commercial heating and cooling. Its rules are spread over Google Drive, Notion and Slack, and
some of them disagree. Marlow answers a question with exact quotes, shows a person only what they may open anyway, and
tells the owners when two documents say different things. The company, its people and all documents are made up.

![Home: the library in folders, two documents that say different things, and the documents people rely on](docs/home.png)

| Page | Its question |
| --- | --- |
| Home | Ask the documents, and settle what two of them say differently: both sentences side by side, with how many answers each one gave. |
| Ask | One question. Each sentence of the answer opens its source at the exact words, and shows how many documents were read. Below the question, the pages most answers come from |
| Questions | What do people ask again and again? The most asked question is the largest card |
| Unanswered | What should be written down next, and by whom? |
| Disagreements | Since when do documents say different things? Their owner marks the right one |
| Documents | Which texts should someone read again? Those that answers use and that are old or say something different stand as pages, the others as a list. Each opens for reading with the quoted words marked; a question beside it leaves only its own words lit |
| Sync, Quality | For the knowledge manager: is the index current, night by night, and which tests pass? |

The switch at the foot of the rail shows the same screens to eight people.

## Run it

```
npm install
npm test
npm run eval
npm run dev        # http://localhost:3000
```

No keys are needed. Data lives in memory and starts fresh with the server. "Now" is December 23, 2026, 9:30.

## How a question is answered

1. **Rights.** `index-store.ts` hands out only documents this person may open. There is no method that reads without a person.
2. **Search.** BM25 over those passages (`lib/bm25.ts`). Word statistics come from them alone, so even a score gives nothing
   away. An embedder can be plugged in and is joined by rank; none is included, and the API reports `keyword` search.
3. **Weak evidence stops here.** If the best passage covers too little of the question, the answer is "not found".
4. **Claude** (`claude-opus-5-6`) returns claims, each with a passage id and a quote. It has no tools.
5. **Code checks every claim.** The quote must stand word for word in a passage from step 1, and every number in the claim
   must be in the quote. What fails is dropped.

Answers in the history are checked again each time they are opened. A cached answer is shared only between people who may
open exactly the same texts.

## How contradictions are found

Rules in `lib/facts.ts` recognize sentences about eight company facts, such as the mileage rate, and read the value.
"70 cents" equals "$0.70" and "quarterly" equals "every 90 days". Code compares values of the same fact and the same kind of
customer or equipment. With a key, Claude also points at sentences the rules miss; the value is still read by code. An owner
of one of the documents marks which one is right. Others can ask the owners to. Marlow shows which is newer and never decides. Facts outside the list
are not compared.

## How the index stays current

`sync/run-sync.ts` checks rights and deletions of every known document first, then writes only the chunks whose text
changed, and saves the cursor last. If one document fails, the cursor stays and the next run repairs it. If a source has not
confirmed the rights of a document for 24 hours, nobody can open it.

## Tests

`tests/permissions.test.ts` has the most important one: for each of the eight people it builds a second index that never held
the documents closed to them, and expects every answer, search, count and contradiction to be identical.

`npm run eval` asks 37 questions and feeds six bad model answers through the checks.

## For a company: its own tables and accounts

The demo needs no sign-in, and a visitor can look at it as any of the example people. With `COMPANY_DATABASE_URL` set, the
switch between people is gone: everybody signs in with an email and a password, and everything is kept in the tables of
`supabase/migrations`. Any Postgres works; on a plain one the setup adds the few parts of Supabase the tables expect.

```
export COMPANY_DATABASE_URL=postgres://...
npm run db:setup -- --example     # tables, example people and their history, moved to end today
npm run account -- nora@pellworth.example
npm run build && npm start
```

- **The database itself hides closed documents.** Marlow reads as the signed-in person, and row level security removes the
  rest before a row leaves Postgres (`src/store/sql-index.ts`). A mistake in the app cannot open a document.
- Passwords are saved as scrypt hashes, session tokens as SHA-256 hashes. A session lasts 12 hours, and a new password ends all of them.
- After five wrong passwords the account waits 15 minutes. Whoever knows an email can cause that wait on purpose.
- There is no screen for accounts and no "forgot password": both go through `npm run account`.
- `tests/company.test.ts` runs in memory with PGlite, and in GitHub Actions on a Postgres 17 server with an ordinary user.

## The public demo

On a host with several servers the demo needs one Postgres database, or each server would show its own data.

1. Run `supabase/migrations/0002_public_demo.sql` in the database. The demo needs no other table.
2. Set `DATABASE_URL` on the host, and `ANTHROPIC_API_KEY` for live answers.

The whole state is one row (`src/lib/shared-state.ts`), and it starts over every day at 8:00 UTC and with every release. One change is
saved at a time. That is enough for a demo. A real customer gets the tables from the other migration files.

All visitors together get `AI_CALLS_PER_DAY` calls to Claude, 40 by default (`src/lib/claude-limit.ts`). After that the app works as it
does without a key.

## What is not verified

- **The model.** Without a key, answers are examples written by hand in the model's format, and the API says `saved`. They test
  search, checks and rights, not Claude. `npm run eval -- --live` asks Claude and writes accuracy, time and cost to `evals/RESULTS.md`; it has never been run.
- **The real connectors.** The Slack, Notion and Drive clients follow the official docs and pass tests with sample responses.
  They have never talked to a live account. The app uses the sample source.
- **The company's tables in real use.** They pass the tests on a Postgres server and hold the same example, but no company runs
  on them yet. Search still ranks in the app (BM25); the ranking function in the migration is not used.

## Limits

- Changes of rights count from the next sync, not from the second they happen in the source.
- Notion: we found no public endpoint that tells who may open a page, so an admin maps top pages to groups. Slack: a run
  reads the last 30 days again, so replies to older threads and deletions in them go unnoticed.
- Text that talks to an AI is kept from the model by a few patterns, and a clever text will pass them. The real protection is
  that the model has no tools and can only quote what the reader may open.
- The threshold for weak evidence was set on the same questions the evals use.
