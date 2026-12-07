import { DAY, toDate, toTime, validDate } from "./data.mjs";

export function summarize(rows, expected) {
  const requests = rows.reduce((total, row) => total + row.requests, 0);
  const errors = rows.reduce((total, row) => total + row.errors, 0);
  return {
    requests,
    errors,
    errorRate: requests ? (errors / requests) * 100 : null,
    observed: rows.length,
    expected,
    complete: rows.length === expected && expected > 0,
  };
}

export function dashboard(data, params = new URLSearchParams()) {
  for (const key of params.keys()) {
    if (!["service", "from", "to", "q"].includes(key))
      throw new RangeError(`Unknown filter: ${key}`);
    if (params.getAll(key).length !== 1)
      throw new RangeError(`Provide ${key} once.`);
  }
  const service = params.get("service") ?? "";
  const query = (params.get("q") ?? "").trim().toLowerCase();
  if (service && !data.services.includes(service))
    throw new RangeError("Choose a service available in this snapshot.");
  const from =
    params.get("from") ??
    (data.max
      ? toDate(Math.max(toTime(data.min), toTime(data.max) - 6 * DAY))
      : null);
  const to = params.get("to") ?? data.max;
  for (const [key, value] of [
    ["from", from],
    ["to", to],
  ]) {
    if (value !== null && !validDate(value))
      throw new RangeError(`${key} must be a real date in YYYY-MM-DD format.`);
  }
  if ((from && !data.min) || (to && !data.max))
    throw new RangeError("This snapshot has no dated observations to filter.");
  if (from && from > to) {
    throw new RangeError("End date must be on or after start date.");
  }
  if (from && (from < data.min || to > data.max)) {
    throw new RangeError("Choose dates within the snapshot.");
  }
  const days = from ? (toTime(to) - toTime(from)) / DAY + 1 : 0;
  const previousFrom = from ? toDate(toTime(from) - days * DAY) : null;
  const previousTo = from ? toDate(toTime(from) - DAY) : null;
  const historyDays = days
    ? Math.max(
        0,
        (toTime(previousTo) -
          Math.max(toTime(previousFrom), toTime(data.min))) /
          DAY +
          1,
      )
    : 0;
  const expectedPairs = data.pairs.filter(
    (pair) => !service || pair.service === service,
  );
  const selected = data.rows.filter(
    (row) => !service || row.service === service,
  );
  const current = selected.filter((row) => row.date >= from && row.date <= to);
  const previous = selected.filter(
    (row) => row.date >= previousFrom && row.date <= previousTo,
  );
  const table = (service ? [service] : data.services)
    .map((name) => {
      const pairs = expectedPairs.filter((pair) => pair.service === name);
      const now = summarize(
        current.filter((row) => row.service === name),
        days * pairs.length,
      );
      const baseline = summarize(
        previous.filter((row) => row.service === name),
        days * pairs.length,
      );
      const comparable =
        now.complete &&
        baseline.complete &&
        now.requests > 0 &&
        baseline.requests > 0;
      const missing = pairs.flatMap((pair) =>
        Array.from({ length: days }, (_, index) => {
          const date = toDate(toTime(from) + index * DAY);
          return current.some(
            (row) =>
              row.service === name &&
              row.region === pair.region &&
              row.date === date,
          )
            ? null
            : { date, region: pair.region };
        }).filter(Boolean),
      );
      const baselineMissing = pairs.flatMap((pair) =>
        Array.from({ length: days }, (_, index) => {
          const date = toDate(toTime(previousFrom) + index * DAY);
          return date < data.min ||
            previous.some(
              (row) =>
                row.service === name &&
                row.region === pair.region &&
                row.date === date,
            )
            ? null
            : { date, region: pair.region };
        }).filter(Boolean),
      );
      return {
        service: name,
        ...now,
        baseline,
        change: comparable ? now.errorRate - baseline.errorRate : null,
        missing,
        baselineMissing,
      };
    })
    .sort(
      (a, b) =>
        (b.change ?? -Infinity) - (a.change ?? -Infinity) ||
        b.errors - a.errors ||
        a.service.localeCompare(b.service),
    );
  const daily = Array.from({ length: days }, (_, index) => {
    const date = toDate(toTime(from) + index * DAY);
    return {
      date,
      ...summarize(
        current.filter((row) => row.date === date),
        expectedPairs.length,
      ),
    };
  });
  const finding =
    table.find(
      (row) => row.change !== null && row.change + Number.EPSILON * 100 >= 0.5,
    ) ?? null;
  const fleet = summarize(
    data.rows.filter((row) => row.date >= from && row.date <= to),
    days * data.pairs.length,
  );
  const eligible = table.filter((row) => row.change !== null).length;
  let findingStatus = eligible ? "quiet" : "unavailable";
  if (!current.some((row) => row.requests > 0))
    findingStatus = current.length ? "no-traffic" : "no-data";
  if (finding) findingStatus = "finding";
  return {
    meta: {
      min: data.min,
      max: data.max,
      services: data.services,
      sourceCount: data.sourceCount,
    },
    filters: { from, to, service, q: query },
    comparison: { from: previousFrom, to: previousTo, days, historyDays },
    summary: summarize(current, days * expectedPairs.length),
    daily,
    table: table.filter((row) => row.service.includes(query)),
    allServices: table,
    quality: data.issues.filter(
      (issue) =>
        (!service || !issue.service || issue.service === service) &&
        (!from ||
          !issue.date ||
          (issue.date >= previousFrom && issue.date <= to)),
    ),
    finding: finding
      ? {
          ...finding,
          shareOfFleetErrors: fleet.errors
            ? (finding.errors / fleet.errors) * 100
            : null,
          fleetComplete: fleet.complete,
        }
      : null,
    findingStatus,
    eligible,
    assessed: table.length,
  };
}
