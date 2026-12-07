"use client";

import Finding from "./finding";
import { useEffect, useRef, useState } from "react";
import { DAY, toDate, toTime } from "../lib/data.mjs";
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

function DailyChart({ daily, service, sectionRef, pending, showAll }) {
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
          <h2 id="trend-title" tabIndex={-1}>
            Daily error rate
          </h2>
          <p>
            {service || "All services"} · Failed requests as a share of traffic
          </p>
        </div>
        <div className="chart-actions">
          {service ? (
            <button
              type="button"
              className="back-to-all"
              disabled={pending}
              onClick={showAll}
            >
              All services
            </button>
          ) : null}
          <span className="legend">
            <i aria-hidden="true" /> Error rate
          </span>
        </div>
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
    <details
      className="panel data-notes result-target"
      id="data-notes"
      tabIndex={-1}
    >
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
        {data.comparison.historyDays < data.comparison.days ? (
          <p className="history-note">
            {data.comparison.historyDays === 0
              ? "The previous period is outside this snapshot."
              : "Part of the previous period is outside this snapshot."}{" "}
            History before {fullDate(data.meta.min)} was not supplied, so this
            period cannot be fully compared.
          </p>
        ) : null}
        {data.allServices.flatMap((row) =>
          [
            { key: "missing", label: "selected period" },
            { key: "baselineMissing", label: "previous period" },
          ]
            .filter((period) => row[period.key].length)
            .map((period) => (
              <details
                className="missing-group"
                key={`${row.service}/${period.key}`}
              >
                <summary>
                  {row.service} · {row[period.key].length} unavailable
                  observation{row[period.key].length === 1 ? "" : "s"} in the{" "}
                  {period.label}
                </summary>
                <ul>
                  {row[period.key].map((missing) => (
                    <li key={`${missing.date}/${missing.region}`}>
                      {fullDate(missing.date)} · {missing.region}
                    </li>
                  ))}
                </ul>
              </details>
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
  const [sort, setSort] = useState("change");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [dateError, setDateError] = useState("");
  const endDateRef = useRef(null);
  const controller = useRef(null);
  const errorBox = useRef(null);
  const overviewRef = useRef(null);
  const chartRef = useRef(null);
  const servicesRef = useRef(null);
  const destinationRef = useRef(null);
  const retryRef = useRef({
    filters: initial.filters,
    destination: "overview",
    historyMode: "push",
  });
  useEffect(() => () => controller.current?.abort(), []);

  useEffect(() => {
    function restoreView() {
      const params = new URLSearchParams(window.location.search);
      const filters = {};
      for (const key of ["service", "from", "to"]) {
        if (params.has(key)) filters[key] = params.get(key);
      }
      apply(filters, "overview", "restore");
    }
    window.addEventListener("popstate", restoreView);
    return () => window.removeEventListener("popstate", restoreView);
  }, []);

  // Wait for React to commit the new results before moving focus and scrolling.
  useEffect(() => {
    if (!destinationRef.current) return;
    const target =
      destinationRef.current === "chart"
        ? chartRef.current
        : destinationRef.current === "services"
          ? servicesRef.current
          : overviewRef.current;
    destinationRef.current = null;
    target?.focus({ preventScroll: true });
    scrollToResult(target);
  }, [data]);

  async function apply(
    filters,
    destination = "overview",
    historyMode = "push",
  ) {
    if (filters.from && filters.to && filters.from > filters.to) {
      setDateError("End date must be on or after start date.");
      requestAnimationFrame(() => endDateRef.current?.focus());
      return;
    }
    setDateError("");
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setPending(true);
    setError("");
    retryRef.current = { filters, destination, historyMode };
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
      if (historyMode === "push") {
        const view = new URLSearchParams();
        for (const key of ["service", "from", "to"]) {
          if (next.filters[key]) view.set(key, next.filters[key]);
        }
        const url = `${window.location.pathname}${view.size ? `?${view}` : ""}`;
        if (url !== `${window.location.pathname}${window.location.search}`) {
          window.history.pushState(null, "", url);
        }
      }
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
  function selectRange(days) {
    const to = data.meta.max;
    const from = days
      ? toDate(Math.max(toTime(data.meta.min), toTime(to) - (days - 1) * DAY))
      : data.meta.min;
    apply({ ...data.filters, from, to });
  }
  const visible = data.allServices
    .filter((row) => row.service.includes(query.trim().toLowerCase()))
    .sort(
      (a, b) =>
        (b[sort] ?? -Infinity) - (a[sort] ?? -Infinity) ||
        b.errors - a.errors ||
        a.service.localeCompare(b.service),
    );
  const sortDescription = {
    change: "Sorted by increase in error rate, then failed requests",
    errors: "Sorted by failed requests",
    errorRate: "Sorted by error rate, then failed requests",
  }[sort];
  const apiParams = new URLSearchParams();
  for (const key of ["service", "from", "to"])
    if (data.filters[key]) apiParams.set(key, data.filters[key]);
  if (query.trim()) apiParams.set("q", query.trim());
  const unapplied = ["service", "from", "to"].some(
    (key) => draft[key] !== data.filters[key],
  );
  const scope = data.filters.service || "All services";
  const coverage = data.summary;
  return (
    <>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Service operations overview">
          <span className="brand-mark" aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
          </span>
          <span>Service operations</span>
        </a>
        <nav className="section-nav" aria-label="Dashboard sections">
          {[
            { label: "Overview", id: "overview", symbol: "▦" },
            { label: "Daily trend", id: "trend-title", symbol: "⌁" },
            { label: "Services", id: "services-title", symbol: "≡" },
            { label: "Data notes", id: "data-notes", symbol: "◌" },
          ].map((item) => (
            <a
              key={item.id}
              href={`#${item.id}`}
              onClick={(event) => {
                if (
                  event.metaKey ||
                  event.ctrlKey ||
                  event.shiftKey ||
                  event.altKey
                )
                  return;
                event.preventDefault();
                const target = document.getElementById(item.id);
                if (item.id === "data-notes") target.open = true;
                target?.focus({ preventScroll: true });
                scrollToResult(target);
              }}
            >
              <span aria-hidden="true">{item.symbol}</span>
              {item.label}
            </a>
          ))}
        </nav>
        <div className="sidebar-context">
          <span>
            {data.meta.services.length} service
            {data.meta.services.length === 1 ? "" : "s"} in this snapshot
          </span>
          <span className="snapshot">
            Snapshot through <b>{fullDate(data.meta.max)}</b>
          </span>
        </div>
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
              disabled={pending}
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
              disabled={pending}
              min={data.meta.min ?? undefined}
              max={data.meta.max ?? undefined}
              value={draft.from ?? ""}
              onChange={(event) => {
                setDateError("");
                setDraft({ ...draft, from: event.target.value });
              }}
              required={Boolean(data.meta.min)}
            />
          </label>
          <label>
            To
            <input
              type="date"
              name="to"
              disabled={pending}
              ref={endDateRef}
              aria-invalid={Boolean(dateError)}
              aria-describedby={dateError ? "date-error" : undefined}
              min={data.meta.min ?? undefined}
              max={data.meta.max ?? undefined}
              value={draft.to ?? ""}
              onChange={(event) => {
                setDateError("");
                setDraft({ ...draft, to: event.target.value });
              }}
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
          <div className="range-presets" role="group" aria-label="Date presets">
            <span>Quick ranges</span>
            <button
              type="button"
              disabled={pending || !data.meta.max}
              onClick={() => selectRange(7)}
            >
              Latest 7 days
            </button>
            <button
              type="button"
              disabled={pending || !data.meta.max}
              onClick={() => selectRange(14)}
            >
              Latest 14 days
            </button>
            <button
              type="button"
              disabled={pending || !data.meta.max}
              onClick={() => selectRange(null)}
            >
              Full snapshot
            </button>
          </div>
          {dateError ? (
            <p id="date-error" className="date-error" role="alert">
              {dateError}
            </p>
          ) : null}
          {unapplied && !pending ? (
            <p className="unapplied" role="status">
              Unapplied changes. Select Apply filters to update the results.
            </p>
          ) : null}
        </form>
        {error ? (
          <div className="error-box" role="alert" tabIndex={-1} ref={errorBox}>
            <b>Could not update this view</b>
            <p>{error}</p>
            <button
              type="button"
              onClick={() =>
                apply(
                  retryRef.current.filters,
                  retryRef.current.destination,
                  retryRef.current.historyMode,
                )
              }
            >
              Retry selection
            </button>
          </div>
        ) : null}
        <div
          className="view-status result-target"
          id="overview"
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
            pending={pending}
            showAll={() => apply({ ...data.filters, service: "" }, "chart")}
          />
          <section
            className="panel service-panel result-target"
            aria-labelledby="services-title"
            ref={servicesRef}
            tabIndex={-1}
          >
            <div className="section-heading">
              <div>
                <h2 id="services-title" tabIndex={-1}>
                  Service breakdown
                </h2>
                <p>{sortDescription}</p>
              </div>
              <div className="table-tools">
                <label>
                  Sort services
                  <select
                    name="sort"
                    value={sort}
                    onChange={(event) => setSort(event.target.value)}
                  >
                    <option value="change">Error-rate increase</option>
                    <option value="errors">Failed requests</option>
                    <option value="errorRate">Error rate</option>
                  </select>
                </label>
                <label className="search">
                  Search services
                  <input
                    name="q"
                    type="search"
                    autoComplete="off"
                    placeholder={
                      data.filters.service
                        ? `Search within ${data.filters.service}…`
                        : "e.g. payments…"
                    }
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                  />
                </label>
              </div>
            </div>
            {data.filters.service ? (
              <div className="table-scope">
                <span>Showing {data.filters.service}</span>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() =>
                    apply({ ...data.filters, service: "" }, "services")
                  }
                >
                  All services
                </button>
              </div>
            ) : null}
            <p className="mobile-table-hint">
              Scroll sideways for change, requests, and readings.
            </p>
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
                    <th scope="col">Errors</th>
                    <th scope="col">Error rate</th>
                    <th scope="col">
                      Change <abbr title="Percentage points">pp</abbr>
                    </th>
                    <th scope="col">Requests</th>
                    <th scope="col">Readings</th>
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
                          <span className="service-avatar" aria-hidden="true">
                            {row.service.slice(0, 1).toUpperCase()}
                          </span>
                          <span className="service-name">{row.service}</span>
                          <span aria-hidden="true">↗</span>
                        </button>
                      </th>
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
                              : data.comparison.historyDays <
                                  data.comparison.days
                                ? "Earlier history not supplied"
                                : `Readings now ${row.observed}/${row.expected}, previous ${row.baseline.observed}/${row.baseline.expected}`}
                          </small>
                        ) : null}
                      </td>
                      <td>
                        {row.observed ? number(row.requests) : "Unavailable"}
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
                  ? data.filters.service
                    ? `No match within ${data.filters.service}. Select All services to search across services.`
                    : "No services match your search. Try a different name."
                  : "No usable services found. Check the source file."}
              </p>
            ) : null}
            <p className="table-note">
              Change compares {dateLabel(data.filters.from)}–
              {dateLabel(data.filters.to)} with{" "}
              {dateLabel(data.comparison.from)}–{dateLabel(data.comparison.to)}.
              Change is in percentage points. Readings show usable / expected
              daily service-region observations. Incomplete or zero-traffic
              comparisons are unavailable.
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
