const numbers = new Intl.NumberFormat("en-US");
const dates = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
const fullDates = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
export const number = (value) => numbers.format(value);
export const percent = (value) =>
  value === null ? "Unavailable" : `${value.toFixed(2)}%`;
export const dateLabel = (value) =>
  value ? dates.format(new Date(`${value}T00:00:00Z`)) : "—";
export const fullDate = (value) =>
  value
    ? fullDates.format(new Date(`${value}T00:00:00Z`))
    : "No dated observations";
export function changeLabel(value) {
  if (value === null) return "Unavailable";
  if (value === 0) return "0.00 pp";
  if (Math.abs(value) < 0.005) return `${value > 0 ? "+" : "−"}<0.01 pp`;
  return `${value > 0 ? "+" : ""}${value.toFixed(2)} pp`;
}
