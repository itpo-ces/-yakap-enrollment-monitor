export function localDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function formatDatasetLabel(dataset) {
  const date = new Date(`${dataset.periodDate}T00:00:00`);
  const period = Number.isNaN(date.getTime())
    ? dataset.periodDate
    : new Intl.DateTimeFormat(undefined, { month: 'short', year: 'numeric' }).format(date);
  return `${dataset.unit} · ${period}`;
}
