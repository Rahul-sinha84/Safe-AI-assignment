import { loadSnapshot } from "../lib/source.mjs";
import { dashboard } from "../lib/dashboard.mjs";
import Board from "./board";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }) {
  try {
    const values = await searchParams;
    const params = new URLSearchParams();
    for (const key of ["service", "from", "to"]) {
      if (values[key] !== undefined) {
        for (const value of [values[key]].flat()) params.append(key, value);
      }
    }
    return <Board initial={dashboard(await loadSnapshot(), params)} />;
  } catch (error) {
    return (
      <main id="main">
        <h1>
          {error instanceof RangeError
            ? "Invalid dashboard filters"
            : "Usage data unavailable"}
        </h1>
        <p>
          {error instanceof RangeError
            ? error.message
            : "Check the source JSON file, then reload the page."}
        </p>
        <a href="/">Open morning overview</a>
      </main>
    );
  }
}
