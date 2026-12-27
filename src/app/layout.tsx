import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Library } from "@/components/Library";
import { Sidebar } from "@/components/Sidebar";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { documentListView } from "@/server/views/documents";
import { overviewView, sessionView } from "@/server/views/overview";
import "./globals.css";

export const metadata: Metadata = { title: "Marlow", description: "Answers from Pellworth Mechanical's own documents." };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const { company, people } = sessionView(person);
  const { openContradictions, openGaps } = await overviewView(marlow, person);
  const documents = await documentListView(marlow, person);

  return (
    <html lang="en">
      <body>
        <div className="shell">
          <Sidebar
            company={company.name} people={people} personId={person.id}
            disagreementCount={openContradictions} unansweredCount={openGaps}
          />
          <Library key={person.id} documents={documents.map(({ id, title, source, ownerName }) => ({ id, title, source, ownerName }))} />
          <main className="page">{children}</main>
        </div>
      </body>
    </html>
  );
}
