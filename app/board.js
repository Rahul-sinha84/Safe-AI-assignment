"use client";

import Finding from "./finding";
import { useEffect, useRef, useState } from "react";
import {
  dateLabel,
  fullDate,
  number,
  percent,
  changeLabel,
} from "../lib/format.mjs";

function scrollToResult(element, block = "start") {
  element?.scrollIntoView({
    behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
      ? "instant"
      : "smooth",
    block,
  });
}

function DailyChart({ daily, service, sectionRef }) {
  const [active, setActive] = useState(null);
  const readingRef = useRef(null);
  const selected = daily.find((day) => day.date === active) ?? daily.at(-1);
  const ceiling =
    Math.max(
      1,
      ...daily.filter((day) => day.complete).map((day) => day.errorRate ?? 0),
    ) * 1.15;
  return (
    <section
      className="panel trend result-target"
      aria-labelledby="trend-title"
      ref={sectionRef}
      tabIndex={-1}
    >
      <div className="section-heading">
        <div>
          <h2 id="trend-title">Daily error rate</h2>
          <p>
            {service || "All services"} · Failed requests as a share of traffic
          </p>
        </div>
        <span className="legend">
          <i aria-hidden="true" /> Error rate
        </span>
      </div>
      {daily.length ? (
        <>
          <div className="chart-scroll">
            <div
              className="chart"
              style={{ minWidth: daily.length > 14 ? "620px" : undefined }}
            >
              <div className="axis" aria-hidden="true">
                <span>{ceiling.toFixed(1)}%</span>
                <span>{(ceiling / 2).toFixed(1)}%</span>
                <span>0%</span>
              </div>
              <div
                className="bars"
                style={{
                  gridTemplateColumns: `repeat(${daily.length}, minmax(0, 1fr))`,
                }}
              >
                {daily.map((day, index) => (
                  <div className="day-column" key={day.date}>
                    <button
                      type="button"
                      className={`bar-target ${selected?.date === day.date ? "selected" : ""}`}
                      aria-label={`${fullDate(day.date)}, ${percent(day.errorRate)}, ${number(day.errors)} errors of ${number(day.requests)} requests, ${day.observed} of ${day.expected} observations`}
                      onMouseEnter={() => setActive(day.date)}
                      onFocus={() => setActive(day.date)}
                      onClick={() => {
                        setActive(day.date);
                        scrollToResult(readingRef.current, "nearest");
                      }}
                    >
                      {day.complete && day.errorRate !== null ? (
                        <span
                          className="bar"
                          style={{
                            height: `${Math.max(1, (day.errorRate / ceiling) * 100)}%`,
                          }}
                        />
                      ) : (
                        <span className="missing-mark" aria-hidden="true">
                          —
                        </span>
                      )}
                    </button>
                    <span className="day-label">
                      {daily.length <= 7 ||
                      index === 0 ||
                      index === daily.length - 1 ||
                      index % 5 === 0
                        ? dateLabel(day.date)
                        : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <div className="chart-reading" aria-live="polite" ref={readingRef}>
            <b>{fullDate(selected.date)}</b>
            <span>{percent(selected.errorRate)} error rate</span>
            <span>
              {number(selected.errors)} / {number(selected.requests)} requests
              failed
            </span>
            {!selected.complete ? (
              <span className="warning-text">
                Partial coverage · {selected.observed} of {selected.expected}{" "}
                observations
              </span>
            ) : null}
          </div>
          <details className="daily-details">
            <summary>View daily values</summary>
            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table>
                <caption className="sr-only">
                  Daily observations for the active filters
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Date</th>
                    <th scope="col">Requests</th>
                    <th scope="col">Errors</th>
                    <th scope="col">Error rate</th>
                    <th scope="col">Coverage</th>
                  </tr>
                </thead>
                <tbody>
                  {daily.map((day) => (
                    <tr key={day.date}>
                      <th scope="row">{fullDate(day.date)}</th>
                      <td>{number(day.requests)}</td>
                      <td>{number(day.errors)}</td>
                      <td>{percent(day.errorRate)}</td>
                      <td>
                        {day.observed}/{day.expected}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        </>
      ) : (
        <p className="empty">
          There are no daily observations. Add a valid usage snapshot to begin.
        </p>
      )}
    </section>
  );
}

function DataNotes({ data }) {
  return (
    <details className="panel data-notes">
      <summary>
        Data notes{" "}
        <span>
          {data.quality.length
            ? `${data.quality.length} recorded issues including the comparison`
            : "No recorded issues in these periods"}
        </span>
      </summary>
      <div className="notes-content">
        <p>
          Daily reporting is assumed for every service and region found in this
          export. Coverage measures usable observations. A new export may need a
          reporting schedule to distinguish missing readings from service
          launches.
        </p>
        <p>
          Identical observations count once. Conflicting readings are excluded.
          Valid traffic remains usable when latency or cost is unavailable.
          Error rate uses total errors divided by total requests.
        </p>
        {data.allServices.flatMap((row) =>
          row.missing.map((missing) => (
            <p
              className="note"
              key={`${row.service}/${missing.date}/${missing.region}`}
            >
              <b>{row.service}</b> · {fullDate(missing.date)} · {missing.region}{" "}
              · No usable observation
            </p>
          )),
        )}
        {data.allServices.flatMap((row) =>
          row.baselineMissing.map((missing) => (
            <p
              className="note"
              key={`baseline/${row.service}/${missing.date}/${missing.region}`}
            >
              <b>{row.service}</b> · {fullDate(missing.date)} · {missing.region}{" "}
              · No usable baseline observation
            </p>
          )),
        )}
        {data.quality.map((issue, index) => (
          <div className="note" key={index}>
            <b>{issue.service || "Unknown service"}</b> ·{" "}
            {issue.date ? fullDate(issue.date) : "Undated record"}
            <p>
              {issue.message} Source record
              {issue.records.length === 1 ? "" : "s"} {issue.records.join(", ")}
              .
            </p>
          </div>
        ))}
      </div>
    </details>
  );
}

export default function Board({ initial }) {
  const [data, setData] = useState(initial);
  const [draft, setDraft] = useState(initial.filters);
  const [query, setQuery] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const controller = useRef(null);
  const errorBox = useRef(null);
  const overviewRef = useRef(null);
  const chartRef = useRef(null);
  const destinationRef = useRef(null);
  const retryRef = useRef({
    filters: initial.filters,
    destination: "overview",
  });
  useEffect(() => () => controller.current?.abort(), []);

  // Wait for React to commit the new results before moving focus and scrolling.
  useEffect(() => {
    if (!destinationRef.current) return;
    const target =
      destinationRef.current === "chart"
        ? chartRef.current
        : overviewRef.current;
    destinationRef.current = null;
    target?.focus({ preventScroll: true });
    scrollToResult(target);
  }, [data]);

  async function apply(filters, destination = "overview") {
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setPending(true);
    setError("");
    retryRef.current = { filters, destination };
    const params = new URLSearchParams();
    for (const key of ["service", "from", "to"])
      if (filters[key]) params.set(key, filters[key]);
    try {
      const response = await fetch(`/api/dashboard?${params}`, {
        signal: request.signal,
      });
      const next = await response.json();
      if (!response.ok)
        throw new Error(
          next.error || "Could not update the dashboard. Retry the selection.",
        );
      if (request.signal.aborted) return;
      destinationRef.current = destination;
      setData(next);
      setDraft(next.filters);
      setQuery("");
    } catch (failure) {
      if (failure.name !== "AbortError") {
        setError(
          failure.message || "Connection failed. Check the server and retry.",
        );
        requestAnimationFrame(() => errorBox.current?.focus());
      }
    } finally {
      if (!request.signal.aborted) setPending(false);
    }
  }
  const visible = data.allServices.filter((row) =>
    row.service.includes(query.trim().toLowerCase()),
  );
  const apiParams = new URLSearchParams();
  for (const key of ["service", "from", "to"])
    if (data.filters[key]) apiParams.set(key, data.filters[key]);
  if (query.trim()) apiParams.set("q", query.trim());
  const scope = data.filters.service || "All services";
  const coverage = data.summary;
  return (
    <>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Service operations overview">
          <span className="brand-mark" aria-hidden="true">
            s
          </span>
          <span>Service operations</span>
        </a>
        <span className="snapshot">
          Snapshot through <b>{fullDate(data.meta.max)}</b>
        </span>
      </header>
      <main id="main">
        <div className="page-heading">
          <div>
            <h1>Morning review</h1>
            <p>Find the service that needs your attention.</p>
          </div>
          <span className="reporting-period">
            {dateLabel(data.filters.from)} – {fullDate(data.filters.to)}
          </span>
        </div>
        <form
          className="filters"
          onSubmit={(event) => {
            event.preventDefault();
            apply(draft);
          }}
        >
          <label className="service-control">
            Service
            <select
              name="service"
              value={draft.service}
              onChange={(event) =>
                setDraft({ ...draft, service: event.target.value })
              }
            >
              <option value="">All services</option>
              {data.meta.services.map((service) => (
                <option key={service}>{service}</option>
              ))}
            </select>
          </label>
          <label>
            From
            <input
              type="date"
              name="from"
              min={data.meta.min ?? undefined}
              max={data.meta.max ?? undefined}
              value={draft.from ?? ""}
              onChange={(event) =>
                setDraft({ ...draft, from: event.target.value })
              }
              required={Boolean(data.meta.min)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              name="to"
              min={data.meta.min ?? undefined}
              max={data.meta.max ?? undefined}
              value={draft.to ?? ""}
              onChange={(event) =>
                setDraft({ ...draft, to: event.target.value })
              }
              required={Boolean(data.meta.max)}
            />
          </label>
          <button
            className="primary"
            type="submit"
            disabled={pending || !data.meta.max}
          >
            {pending ? "Updating…" : "Apply filters"}
          </button>
          <button
            className="text-button"
            type="button"
            disabled={pending}
            onClick={() => apply({})}
          >
            Reset filters
          </button>
        </form>
        {error ? (
          <div className="error-box" role="alert" tabIndex={-1} ref={errorBox}>
            <b>Could not update this view</b>
            <p>{error}</p>
            <button
              type="button"
              onClick={() =>
                apply(retryRef.current.filters, retryRef.current.destination)
              }
            >
              Retry selection
            </button>
          </div>
        ) : null}
        <div
          className="view-status result-target"
          role="status"
          ref={overviewRef}
          tabIndex={-1}
        >
          {pending
            ? "Loading the selected view…"
            : `${scope} · ${dateLabel(data.filters.from)} – ${dateLabel(data.filters.to)}`}
        </div>
        <div
          aria-busy={pending}
          className={
            pending ? "dashboard-content updating" : "dashboard-content"
          }
        >
          {!coverage.complete && coverage.expected > 0 ? (
            <div className="coverage-warning">
              <b>Partial data</b>
              <span>
                {coverage.observed} of {coverage.expected} service-region
                observations are usable. Totals include the available readings.
                Open Data notes for missing dates.
              </span>
            </div>
          ) : null}
          <Finding
            data={data}
            pending={pending}
            inspect={(service) => apply({ ...data.filters, service }, "chart")}
          />
          <section className="metrics" aria-label="Selected period metrics">
            <article>
              <h2>{coverage.complete ? "Requests" : "Observed requests"}</h2>
              <strong>{number(coverage.requests)}</strong>
              <p>Traffic handled in this period</p>
            </article>
            <article>
              <h2>{coverage.complete ? "Errors" : "Observed errors"}</h2>
              <strong>{number(coverage.errors)}</strong>
              <p>Requests that failed</p>
            </article>
            <article>
              <h2>Error rate</h2>
              <strong>{percent(coverage.errorRate)}</strong>
              <p>Total errors ÷ total requests</p>
            </article>
          </section>
          <DailyChart
            daily={data.daily}
            service={data.filters.service}
            sectionRef={chartRef}
          />
          <section
            className="panel service-panel"
            aria-labelledby="services-title"
          >
            <div className="section-heading">
              <div>
                <h2 id="services-title">Service breakdown</h2>
                <p>Sorted by increase in error rate, then failed requests</p>
              </div>
              <label className="search">
                Search services
                <input
                  name="q"
                  type="search"
                  autoComplete="off"
                  placeholder="e.g. payments…"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
            </div>
            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table>
                <caption className="sr-only">
                  Service metrics for the active dates. Changes compare with the
                  preceding equal-length period.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Service</th>
                    <th scope="col">Requests</th>
                    <th scope="col">Errors</th>
                    <th scope="col">Error rate</th>
                    <th scope="col">
                      Change <abbr title="Percentage points">pp</abbr>
                    </th>
                    <th scope="col">Coverage</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((row) => (
                    <tr key={row.service}>
                      <th scope="row">
                        <button
                          className="service-link"
                          disabled={pending}
                          type="button"
                          onClick={() =>
                            apply(
                              { ...data.filters, service: row.service },
                              "chart",
                            )
                          }
                        >
                          {row.service}
                          <span aria-hidden="true">↗</span>
                        </button>
                      </th>
                      <td>
                        {row.observed ? number(row.requests) : "Unavailable"}
                      </td>
                      <td>
                        {row.observed ? number(row.errors) : "Unavailable"}
                      </td>
                      <td className="rate-value">{percent(row.errorRate)}</td>
                      <td
                        className={
                          row.change !== null &&
                          row.change + Number.EPSILON * 100 >= 0.5
                            ? "warning-text"
                            : ""
                        }
                      >
                        {changeLabel(row.change)}
                        {row.change === null ? (
                          <small className="comparison-reason">
                            {row.baseline.complete && row.complete
                              ? "Needs traffic in both periods"
                              : `Coverage ${row.observed}/${row.expected}, prior ${row.baseline.observed}/${row.baseline.expected}`}
                          </small>
                        ) : null}
                      </td>
                      <td>
                        <span
                          className={
                            row.complete ? "coverage-full" : "coverage-partial"
                          }
                        >
                          {row.observed}/{row.expected}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!visible.length ? (
              <p className="empty" role="status">
                {data.meta.services.length
                  ? "No services match your search. Try a different name."
                  : "No usable services found. Check the source file."}
              </p>
            ) : null}
            <p className="table-note">
              Change compares {dateLabel(data.filters.from)}–
              {dateLabel(data.filters.to)} with{" "}
              {dateLabel(data.comparison.from)}–{dateLabel(data.comparison.to)}.
              Incomplete or zero-traffic comparisons are unavailable.
            </p>
          </section>
          <DataNotes data={data} />
        </div>
        <footer>
          <span>Daily usage snapshot</span>
          <a href={`/api/dashboard?${apiParams}`}>Open this view’s API</a>
        </footer>
      </main>
    </>
  );
}
