import Link from "next/link";
import styles from "./Filter.module.css";

type Choice = { label: string; href: string; isCurrent: boolean; count?: number };

export const Filter = ({ name, choices }: { name: string; choices: Choice[] }) => (
  <nav className={styles.filter} aria-label={name}>
    {choices.map(({ label, href, isCurrent, count }) => (
      <Link key={href} href={href} scroll={false} aria-current={isCurrent || undefined}>{label}{count !== undefined && <span>{count}</span>}</Link>
    ))}
  </nav>
);
