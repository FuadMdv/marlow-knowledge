import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Library } from "@/components/Library";
import { Sidebar } from "@/components/Sidebar";
import { getMarlow } from "@/server";
import { isDemo, signedInPerson } from "@/server/session";
import { documentListView } from "@/server/views/documents";
import { overviewView, sessionView } from "@/server/views/overview";
import "./globals.css";

export const metadata: Metadata = { title: "Marlow", description: "Answers from Pellworth Mechanical's own documents." };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const person = await signedInPerson();
  // Every page sends a stranger to the sign-in screen by itself. That screen stands alone.
  if (!person) return <html lang="en"><body>{children}</body></html>;
  const marlow = await getMarlow();
  const { company, people } = sessionView(person);
  const { openContradictions, openGaps } = await overviewView(marlow, person);
  const documents = await documentListView(marlow, person);

  return (
    <html lang="en">
      <body>
        <div className="shell">
          <Sidebar
            company={company.name} people={people} personId={person.id} isDemo={isDemo()}
            disagreementCount={openContradictions} unansweredCount={openGaps}
          />
          <Library key={person.id} documents={documents.map(({ id, title, source, ownerName }) => ({ id, title, source, ownerName }))} />
          <main className="page">{children}</main>
        </div>
      </body>
    </html>
  );
}
