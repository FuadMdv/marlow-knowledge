"use client";

import { ChevronsUpDown, CircleHelp, Files, FlaskConical, House, LogOut, Menu, MessageSquareText, Quote, RefreshCw, Scale, Search, X, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { post } from "./api";
import { Initials } from "./Initials";
import styles from "./Sidebar.module.css";

type Person = { id: string; name: string; title: string; isAdmin: boolean };
type Props = {
  company: string;
  people: Person[];
  personId: string;
  isDemo: boolean;
  disagreementCount: number;
  unansweredCount: number;
};

/** A narrow rail of icons. A name shows beside its icon under the pointer. On a phone the menu opens with all names. */
export function Sidebar({ company, people, personId, isDemo, disagreementCount, unansweredCount }: Props) {
  const pathname = usePathname();
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  const { isAdmin } = people.find(({ id }) => id === personId)!;
  const item = (href: string, label: string, Icon: LucideIcon, count = 0) => (
    <Link href={href} className={styles.item} aria-current={(href === "/" ? pathname === "/" : pathname.startsWith(href)) ? "page" : undefined} onClick={close}>
      <Icon size={20} strokeWidth={1.75} /><em>{label}</em>{count > 0 && <span>{count}</span>}
    </Link>
  );

  return (
    <header className={styles.sidebar}>
      <div className={styles.top}>
        <Link href="/" className={styles.brand} aria-label={`Marlow, ${company}`} onClick={close}>
          <span className={styles.mark}><Quote size={17} strokeWidth={1.75} fill="currentColor" /></span>
          <span><strong>Marlow</strong><small>{company}</small></span>
        </Link>
        <button className={styles.toggle} aria-expanded={isOpen} aria-controls="menu" onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? <X size={20} strokeWidth={1.75} /> : <Menu size={20} strokeWidth={1.75} />}
          <span className="srOnly">Menu</span>
        </button>
      </div>

      <div id="menu" className={styles.menu} data-open={isOpen}>
        <nav aria-label="Pages">
          {item("/", "Home", House)}
          {item("/ask", "Ask", Search)}
          {item("/questions", "Questions", MessageSquareText)}
          {item("/unanswered", "Unanswered", CircleHelp, unansweredCount)}
          {item("/disagreements", "Disagreements", Scale, disagreementCount)}
          {item("/documents", "Documents", Files)}
        </nav>
        {isAdmin && (
          <nav className={styles.upkeep} aria-label="Upkeep">
            {item("/sync", "Sync", RefreshCw)}
            {item("/quality", "Quality", FlaskConical)}
          </nav>
        )}
        <div className={styles.foot}>
          {isDemo ? <PersonSwitch people={people} personId={personId} onSwitch={close} /> : <SignOut person={people.find(({ id }) => id === personId)!} />}
        </div>
      </div>
    </header>
  );
}

/** For the demo, where nobody has an account. Everything on the screen is computed again with the rights of the chosen person. */
function PersonSwitch({ people, personId, onSwitch }: { people: Person[]; personId: string; onSwitch: () => void }) {
  const router = useRouter();
  const person = people.find(({ id }) => id === personId)!;
  const switchTo = async (id: string) => {
    await post("session", { personId: id });
    onSwitch();
    router.push("/");
    router.refresh();
  };
  return (
    <label className={styles.person}>
      <Initials name={person.name} />
      <span className={styles.name}><strong>{person.name}</strong><small>{person.title}</small></span>
      <ChevronsUpDown size={16} strokeWidth={1.75} />
      <select aria-label="Sample person" value={personId} onChange={(event) => switchTo(event.target.value)}>
        {people.map(({ id, name, title }) => <option key={id} value={id}>{`${name}, ${title.toLowerCase()}`}</option>)}
      </select>
    </label>
  );
}

function SignOut({ person }: { person: Person }) {
  const signOut = async () => {
    await post("sign-out");
    window.location.replace("/sign-in");
  };
  return (
    <button className={styles.person} onClick={signOut} title="Sign out" aria-label={`Sign out ${person.name}`}>
      <Initials name={person.name} />
      <span className={styles.name}><strong>{person.name}</strong><small>Sign out</small></span>
      <LogOut size={16} strokeWidth={1.75} />
    </button>
  );
}
