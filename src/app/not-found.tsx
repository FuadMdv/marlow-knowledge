import Link from "next/link";

export default function NotFound() {
  return (
    <header className="pageHead">
      <div>
        <h1>Nothing here for you</h1>
        <p>It does not exist, or you do not have access to it.</p>
      </div>
      <Link className="button" href="/">Go to Home</Link>
    </header>
  );
}
