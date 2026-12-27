"use client";

import { ChevronRight, Folder, Search } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { SOURCES, type Source } from "@/lib/types";
import styles from "./Library.module.css";
import { SOURCE_ICON, SOURCE_LABEL } from "./sources";

type Listed = { id: string; title: string; source: Source; ownerName: string };
type Shelf = "source" | "owner";

function foldersBy(shelf: Shelf, documents: Listed[]) {
  if (shelf === "source") return SOURCES.map((source) => ({ name: SOURCE_LABEL[source], documents: documents.filter((document) => document.source === source) })).filter(({ documents }) => documents.length);
  return [...Map.groupBy(documents, ({ ownerName }) => ownerName)].map(([name, own]) => ({ name, documents: own })).sort((a, b) => b.documents.length - a.documents.length);
}

/** Everything this person may open, as folders by source or by owner. Stays beside every page. */
export function Library({ documents }: { documents: Listed[] }) {
  const path = decodeURIComponent(usePathname());
  const [shelf, setShelf] = useState<Shelf>("source");
  const [search, setSearch] = useState("");
  const words = search.trim().toLowerCase();
  const found = documents.filter(({ title }) => title.toLowerCase().includes(words));

  return (
    <aside className={styles.library} aria-label="Library">
      <h2>Library <span>{documents.length}</span></h2>
      <label className={styles.search}><Search size={17} strokeWidth={1.75} /><input type="search" placeholder="Find a document" aria-label="Find a document" value={search} onChange={(event) => setSearch(event.target.value)} /></label>
      <div className={styles.switch} role="group" aria-label="Folders by">
        <button aria-pressed={shelf === "source"} onClick={() => setShelf("source")}>Sources</button>
        <button aria-pressed={shelf === "owner"} onClick={() => setShelf("owner")}>Owners</button>
      </div>
      <div className={styles.tree}>
        {foldersBy(shelf, found).map(({ name, documents: inside }, index) => (
          <details key={`${name} ${words}`} open={index === 0 || words !== "" || inside.some(({ id }) => path === `/documents/${id}`)}>
            <summary><ChevronRight size={16} strokeWidth={1.75} /><Folder size={18} strokeWidth={1.75} />{name}<span>{inside.length}</span></summary>
            <ul>
              {inside.map(({ id, title, source }) => {
                const Icon = SOURCE_ICON[source];
                return <li key={id}><Link href={`/documents/${id}`} title={title} aria-current={path === `/documents/${id}` ? "page" : undefined}><Icon size={16} strokeWidth={1.75} /><span>{title}</span></Link></li>;
              })}
            </ul>
          </details>
        ))}
        {found.length === 0 && <p>No document has this name.</p>}
      </div>
    </aside>
  );
}
