import { loadSnapshot } from '../lib/source.mjs';
import { dashboard } from '../lib/dashboard.mjs';
export const dynamic = 'force-dynamic';
export default async function Page() {
  try {
    const data = dashboard(await loadSnapshot());
    return <main id="main"><h1>Service operations</h1><p>Data through {data.meta.max ?? '—'}</p>
      <section className="metrics"><article><h2>Requests</h2><strong>{data.summary.requests.toLocaleString('en-US')}</strong></article>
        <article><h2>Errors</h2><strong>{data.summary.errors.toLocaleString('en-US')}</strong></article>
        <article><h2>Error rate</h2><strong>{data.summary.errorRate?.toFixed(2) ?? '—'}%</strong></article></section>
      <p>{data.filters.from} through {data.filters.to}</p></main>;
  } catch {
    return <main id="main"><h1>Usage data unavailable</h1><p>Check the source JSON file, then reload the page.</p><a href="/">Reload dashboard</a></main>;
  }
}
