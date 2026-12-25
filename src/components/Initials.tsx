import styles from "./Initials.module.css";

export const Initials = ({ name }: { name: string }) => (
  <span className={styles.initials} aria-hidden>{name.split(" ").map((part) => part[0]).join("")}</span>
);
