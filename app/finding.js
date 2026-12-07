"use client";
import {
  dateLabel,
  fullDate,
  number,
  percent,
  changeLabel,
} from "../lib/format.mjs";

export default function Finding({ data, inspect, pending }) {
  const finding = data.finding;
  const titles = {
    quiet: "No service crossed the review threshold",
    unavailable: "Comparison unavailable",
    "no-traffic": "No traffic recorded in this period",
    "no-data": "No usable observations in this period",
  };
  return (
    <section
      className={`finding ${finding ? "needs-review" : "neutral-finding"}`}
      aria-labelledby="finding-title"
    >
      <div className="finding-body">
        <span className="finding-symbol" aria-hidden="true">
          {finding ? "!" : "—"}
        </span>
        <div className="finding-copy">
          <h2 id="finding-title">
            {finding ? (
              <>
                Investigate <span translate="no">{finding.service}</span> first
              </>
            ) : (
              titles[data.findingStatus]
            )}
          </h2>
          {finding ? (
            <>
              <div className="finding-shift" aria-label="Error rate comparison">
                <div>
                  <span>Previous error rate</span>
                  <strong>{percent(finding.baseline.errorRate)}</strong>
                </div>
                <span className="shift-arrow" aria-hidden="true">
                  →
                </span>
                <div>
                  <span>Selected error rate</span>
                  <strong>{percent(finding.errorRate)}</strong>
                </div>
                <span className="change-chip">
                  {changeLabel(finding.change)}
                </span>
              </div>
              <p>
                {number(finding.errors)} failed requests ·{" "}
                {finding.shareOfFleetErrors.toFixed(1)}% of{" "}
                {finding.fleetComplete ? "all" : "observed fleet"} errors in
                this period.
              </p>
            </>
          ) : (
            <p>
              {data.findingStatus === "quiet"
                ? `${data.eligible} of ${data.assessed} services have a complete, positive-traffic comparison. None increased by at least 0.50 percentage points.`
                : "A comparison needs usable daily observations and traffic in both periods. Try a shorter or later date range, or inspect Data notes."}
            </p>
          )}
          {data.filters.from ? (
            <p className="comparison-dates">
              {dateLabel(data.filters.from)}–{fullDate(data.filters.to)}{" "}
              compared with {dateLabel(data.comparison.from)}–
              {fullDate(data.comparison.to)}
            </p>
          ) : null}
        </div>
        {finding ? (
          <button
            type="button"
            className="inspect-button"
            disabled={pending}
            onClick={() => inspect(finding.service)}
          >
            Inspect {finding.service}
            <span aria-hidden="true">↗</span>
          </button>
        ) : null}
      </div>
      <details className="finding-rule">
        <summary>How this is flagged</summary>
        <p>
          Compare the selected dates with the immediately preceding period of
          the same length. Highlight the largest error-rate increase of at least
          0.50 percentage points among services with complete daily
          service-region coverage and positive traffic in both periods. This
          threshold is a review rule. Investigate the service to establish the
          cause.
        </p>
        <p>
          {data.eligible} of {data.assessed} services are eligible for this
          comparison. Incomplete services remain visible in the table.
        </p>
      </details>
    </section>
  );
}
