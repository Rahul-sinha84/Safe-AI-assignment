export const DAY = 86_400_000;
export const toTime = (date) => Date.parse(`${date}T00:00:00Z`);
export const toDate = (timestamp) =>
  new Date(timestamp).toISOString().slice(0, 10);

export function validDate(value) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    Number.isFinite(toTime(value)) &&
    toDate(toTime(value)) === value
  );
}

const identifier = (value) =>
  typeof value === "string" ? value.trim().toLowerCase() : "";
const count = (value) => Number.isSafeInteger(value) && value >= 0;
const measurement = (value) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0;

/** One observation per UTC date, normalized service, and region. Source rows stay untouched. */
export function prepareData(source) {
  if (!Array.isArray(source))
    throw new TypeError(
      "The usage file must contain a JSON array of observations.",
    );
  const groups = new Map();
  const pairs = new Map();
  const issues = [];
  const dates = [];
  function issue(code, message, row, records) {
    issues.push({
      code,
      message,
      date: validDate(row?.date) ? row.date : null,
      service: row?.service ?? null,
      region: row?.region ?? null,
      records,
    });
  }

  source.forEach((raw, index) => {
    const records = [index + 1];
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      issue(
        "invalid-row",
        "Observation must be an object. Excluded.",
        null,
        records,
      );
      return;
    }
    const service = identifier(raw.service);
    const region = identifier(raw.region);
    const row = { ...raw, service, region };
    if (!validDate(raw.date) || !service || !region) {
      issue(
        "invalid-identity",
        "A real ISO date, service, and region are required. Excluded.",
        row,
        records,
      );
      return;
    }
    if (service !== raw.service || region !== raw.region) {
      issue(
        "normalized-name",
        "Trimmed and lowercased identifiers for matching.",
        row,
        records,
      );
    }
    dates.push(row.date);
    pairs.set(JSON.stringify([service, region]), { service, region });
    const key = JSON.stringify([row.date, service, region]);
    if (!groups.has(key)) groups.set(key, new Map());
    const signature = JSON.stringify([
      row.requests,
      row.errors,
      row.p95_ms,
      row.cost_usd,
    ]);
    const variants = groups.get(key);
    if (variants.has(signature)) {
      variants.get(signature).records.push(index + 1);
      issue("duplicate", "Identical observation counted once.", row, records);
    } else {
      variants.set(signature, { row, records });
    }
  });

  const rows = [];
  for (const variants of groups.values()) {
    const { row, records } = variants.values().next().value;
    if (variants.size > 1) {
      issue(
        "conflict",
        "Different readings share an observation identity. All variants excluded.",
        row,
        [...variants.values()].flatMap((value) => value.records),
      );
      continue;
    }
    if (
      !count(row.requests) ||
      !count(row.errors) ||
      row.errors > row.requests
    ) {
      issue(
        "invalid-counts",
        "Requests and errors must be nonnegative integers, with errors ≤ requests. Excluded.",
        row,
        records,
      );
      continue;
    }
    const clean = { ...row };
    if (!measurement(row.p95_ms)) {
      clean.p95_ms = null;
      issue(
        "unavailable-latency",
        "Latency unavailable. Traffic retained.",
        row,
        records,
      );
    }
    if (!measurement(row.cost_usd)) {
      clean.cost_usd = null;
      issue(
        "unavailable-cost",
        "Cost unavailable or an unexplained negative adjustment. Traffic retained.",
        row,
        records,
      );
    }
    rows.push(clean);
  }
  dates.sort();
  return {
    rows: rows.sort((a, b) => a.date.localeCompare(b.date)),
    issues,
    pairs: [...pairs.values()],
    services: [
      ...new Set([...pairs.values()].map((pair) => pair.service)),
    ].sort(),
    min: dates[0] ?? null,
    max: dates.at(-1) ?? null,
    sourceCount: source.length,
  };
}
