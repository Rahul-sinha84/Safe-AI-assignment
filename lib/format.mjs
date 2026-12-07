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
export const changeLabel = (value) =>
  value === null
    ? "Unavailable"
    : `${value > 0 ? "+" : ""}${value.toFixed(2)} pp`;
