"use client";

import { Quote } from "lucide-react";
import { useState, type FormEvent } from "react";
import { messageOf, post } from "./api";
import styles from "./SignInForm.module.css";

export function SignInForm() {
  const [error, setError] = useState("");
  const [isSending, setIsSending] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { email, password } = Object.fromEntries(new FormData(event.currentTarget));
    setIsSending(true);
    setError("");
    try {
      await post("sign-in", { email, password });
      // A full load, so nothing seen by the person before stays in this tab.
      window.location.replace("/");
    } catch (problem) {
      setError(messageOf(problem));
      setIsSending(false);
    }
  }

  return (
    <main className={styles.screen}>
      <form className={styles.form} onSubmit={submit}>
        <h1><Quote size={24} strokeWidth={1.75} fill="currentColor" />Marlow</h1>
        <label>Email<input name="email" type="email" autoComplete="username" required autoFocus /></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required /></label>
        {error && <p role="alert">{error}</p>}
        <button className="button" disabled={isSending}>Sign in</button>
      </form>
    </main>
  );
}
