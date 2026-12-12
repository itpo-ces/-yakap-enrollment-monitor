import { alphaLabel, fullName } from './decision-ui.js';
import { escapeHtml } from './table-view.js';

export function dependentOptions(dependents, selected) {
  return dependents.map(item => `<option value="${escapeHtml(item.id)}"${item.id === selected ? ' selected' : ''}>
    ${escapeHtml(`${fullName(item)} · ${item.memberPin || 'No PIN'} · ${item.barangay || 'No barangay'}`)}</option>`).join('');
}

export function searchDependents(dependents, query) {
  const needle = String(query).trim().toLowerCase();
  return dependents.filter(item => [fullName(item), item.memberPin, item.barangay]
    .some(value => String(value || '').toLowerCase().includes(needle))).slice(0, 50);
}

export function dependentRecordSummary(record, numbered = true) {
  const fields = [
    ['Last name', record.lastName], ['First name', record.firstName], ['Middle name', record.middleName],
    ['Member PIN', record.memberPin], ['Sex', record.sex], ['Birthday', record.birthday],
    ['Marital status', record.maritalStatus], ['Barangay', record.barangay], ['Municipality', record.municipality],
    ['Province', record.province], ['Employer', record.employer], ['YAKAP member', record.memberStd || record.member],
    ['YAKAP facility', record.facility], ['With FPE', record.fpeStd || record.withFpe], ['Badge number', record.badge],
    ['Source row', record.srcRow]
  ].filter(([, value]) => value !== undefined && value !== '');
  return `<div class="step-heading">${numbered ? '<span class="step-number">1</span>' : ''}
    <div><h3>${numbered ? 'Review the YAKAP registration' : 'Selected YAKAP registration'}</h3>
    <p>These source values are never changed.</p></div></div><dl class="dependent-record-summary">${fields.map(([label, value]) =>
      `<div><dt>${escapeHtml(label)}</dt><dd>${escapeHtml(value)}</dd></div>`).join('')}</dl>`;
}

export function principalOptions(principals, selected) {
  return `<option value="">Choose a principal</option>${principals.map(item =>
    `<option value="${escapeHtml(item.id)}"${item.id === selected ? ' selected' : ''}>${escapeHtml(alphaLabel(item))}</option>`).join('')}`;
}

export function principalChoices(alpha, dependent, selected, query = '') {
  const selectedItem = alpha.find(item => item.id === selected);
  if (!query) {
    const suggestions = suggestedPrincipals(alpha, dependent).map(row => row.item);
    return selectedItem && !suggestions.some(item => item.id === selectedItem.id)
      ? [selectedItem, ...suggestions]
      : suggestions;
  }
  return alpha.filter(item => alphaLabel(item).toLowerCase().includes(query.toLowerCase())).slice(0, 50);
}

export function principalSuggestions(alpha, dependent, selected) {
  const suggestions = suggestedPrincipals(alpha, dependent);
  if (!suggestions.length) {
    return `<p class="muted suggestion-empty">No surname-based suggestions. Search the Alpha List to choose a principal.</p>`;
  }
  return `<div class="suggestion-heading"><strong>Suggested principals</strong><span>Up to 10 · not evidence</span></div>
    <div class="principal-suggestions">${suggestions.map(row =>
      `<button class="principal-suggestion${row.item.id === selected ? ' selected' : ''}" type="button"
        data-select-principal="${escapeHtml(row.item.id)}"><span>${escapeHtml(alphaLabel(row.item))}</span>
        <small>${escapeHtml(row.reason)}</small></button>`).join('')}</div>`;
}

export function principalSummary(context, alphaId) {
  const principal = context.model.alpha.find(item => item.id === alphaId);
  if (!principal) return '';
  const match = context.model.confirmed.find(item => item.alphaId === principal.id);
  const dependentCount = context.model.dependents.filter(item => item.principalAlphaId === principal.id).length;
  const enrollment = match?.yakap
    ? `YAKAP: ${match.yakap.memberStd === 'Yes' ? 'Enrolled' : 'Matched, not enrolled'}`
    : 'No confirmed YAKAP match';
  return `<div class="principal-preview" aria-live="polite"><div><span class="eyebrow">Selected principal</span>
    <strong>${escapeHtml(alphaLabel(principal))}</strong></div><dl>
    <div><dt>Status</dt><dd>${escapeHtml(principal.pstatus || 'Not provided')}</dd></div>
    <div><dt>YAKAP</dt><dd>${escapeHtml(enrollment)}</dd></div>
    <div><dt>Linked dependents</dt><dd>${dependentCount}</dd></div></dl></div>`;
}

export function suggestedPrincipals(alpha, dependent) {
  return alpha.map(item => ({ ...principalSuggestion(item, dependent), item }))
    .filter(row => row.score > 0)
    .sort((left, right) => right.score - left.score || fullName(left.item).localeCompare(fullName(right.item)))
    .slice(0, 10);
}

function principalSuggestion(alpha, dependent) {
  if (alpha.nLast === dependent.nLast) return { score: 3, reason: 'Last names match' };
  if (alpha.nMiddle === dependent.nLast) return { score: 2, reason: 'Principal middle name matches dependent surname' };
  if (alpha.nLast === dependent.nMiddle) return { score: 1, reason: 'Dependent middle name matches principal surname' };
  return { score: 0, reason: '' };
}
