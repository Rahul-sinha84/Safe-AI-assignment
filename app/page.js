import { loadSnapshot } from "../lib/source.mjs";
import { dashboard } from "../lib/dashboard.mjs";
import Board from "./board";
export const dynamic = "force-dynamic";
export default async function Page() {
  try {
    return <Board initial={dashboard(await loadSnapshot())} />;
  } catch {
    return (
      <main id="main">
        <h1>Usage data unavailable</h1>
        <p>Check the source JSON file, then reload the page.</p>
        <a href="/">Reload dashboard</a>
      </main>
    );
  }
}
