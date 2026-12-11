const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatPeriod(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value));
  if (!match) throw new Error('Choose a valid period date.');
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (date.getFullYear() !== Number(match[1])
      || date.getMonth() !== Number(match[2]) - 1
      || date.getDate() !== Number(match[3])) {
    throw new Error('Choose a valid period date.');
  }
  const month = months[date.getMonth()];
  return { short: `${month} ${date.getFullYear()}`, full: `${match[3]} ${month} ${date.getFullYear()}` };
}

export function normalizeDataset(input, datasetId = crypto.randomUUID(), now = new Date().toISOString()) {
  const unit = String(input.unit || '').trim();
  if (!unit) throw new Error('Unit name is required.');
  const period = formatPeriod(input.periodDate);
  return {
    datasetId,
    name: `${unit} · ${period.short}`,
    unit,
    periodDate: String(input.periodDate),
    prescribedStrength: String(input.prescribedStrength || ''),
    createdAt: now,
    updatedAt: now,
    archived: false,
    lastSnapshotVersion: null,
    kpi: {}
  };
}
