import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Sidebar } from "@/components/Sidebar";
import { getMarlow } from "@/server";
import { currentPerson } from "@/server/session";
import { overviewView, sessionView } from "@/server/views/overview";
import "./globals.css";

export const metadata: Metadata = { title: "Marlow", description: "Answers from Pellworth Mechanical's own documents." };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [marlow, person] = [await getMarlow(), await currentPerson()];
  const { company, people } = sessionView(person);
  const { openContradictions, openGaps } = await overviewView(marlow, person);

  return (
    <html lang="en">
      <body>
        <div className="shell">
          <Sidebar
            company={company.name} people={people} personId={person.id}
            disagreementCount={openContradictions} unansweredCount={openGaps}
          />
          <main className="page">{children}</main>
        </div>
      </body>
    </html>
  );
}
