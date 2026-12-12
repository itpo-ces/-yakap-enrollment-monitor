import { escapeHtml } from './table-view.js';

let manualObserver;

export function manualPage(markdown = globalThis.__YEM_USER_MANUAL__ || '') {
  const { headings, html } = renderManualMarkdown(markdown);
  return `<div class="manual-heading"><div><span class="eyebrow">Help and documentation</span>
    <h1>User Manual</h1><p>Find operating guidance without leaving the application.</p></div></div>
    <div class="manual-layout">
      <details class="manual-toc card" open><summary>On this page</summary>
        <nav aria-label="User Manual table of contents">${tocMarkup(headings)}</nav>
      </details>
      <article class="manual-content card">${html}</article>
    </div>`;
}

export function initManual(initialSection = '') {
  const toc = document.querySelector('.manual-toc');
  const headings = [...document.querySelectorAll('.manual-content h2, .manual-content h3')];
  if (!toc || !headings.length) return;
  toc.open = !matchMedia('(max-width: 767px)').matches;
  manualObserver?.disconnect();
  const activate = id => {
    document.querySelectorAll('.manual-toc a').forEach(link => {
      if (link.dataset.manualId === id) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    const activeLink = toc.querySelector(`[data-manual-id="${CSS.escape(id)}"]`);
    if (toc.open && activeLink) activeLink.scrollIntoView({ block: 'nearest' });
  };
  const scrollTo = (id, smooth = true) => {
    const heading = document.getElementById(id);
    if (!heading) return;
    heading.scrollIntoView({ behavior: smooth && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 'smooth' : 'auto', block: 'start' });
    activate(id);
    history.replaceState(null, '', `#/manual/${encodeURIComponent(id)}`);
  };
  toc.querySelectorAll('a').forEach(link => link.addEventListener('click', event => {
    event.preventDefault();
    scrollTo(link.dataset.manualId);
    if (matchMedia('(max-width: 767px)').matches) toc.open = false;
  }));
  manualObserver = new IntersectionObserver(entries => {
    const visible = entries.filter(entry => entry.isIntersecting)
      .sort((left, right) => left.boundingClientRect.top - right.boundingClientRect.top);
    if (!visible.length) return;
    const id = visible[0].target.id;
    activate(id);
    history.replaceState(null, '', `#/manual/${encodeURIComponent(id)}`);
  }, { rootMargin: '-90px 0px -72% 0px', threshold: 0 });
  headings.forEach(heading => manualObserver.observe(heading));
  if (initialSection) requestAnimationFrame(() => scrollTo(initialSection, false));
}

export function renderManualMarkdown(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const headings = [];
  const blocks = [];
  let paragraph = [];
  let index = 0;
  const flushParagraph = () => {
    if (!paragraph.length) return;
    blocks.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`);
    paragraph = [];
  };
  while (index < lines.length) {
    const line = lines[index];
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (!line.trim()) { flushParagraph(); index += 1; continue; }
    if (heading) {
      flushParagraph();
      const level = heading[1].length;
      const id = uniqueSlug(plainText(heading[2]), headings);
      headings.push({ level, id, title: plainText(heading[2]) });
      blocks.push(level === 1 ? `<h1 id="${id}">${inlineMarkdown(heading[2])}</h1>`
        : `<h${level} id="${id}">${inlineMarkdown(heading[2])}</h${level}>`);
      index += 1;
      continue;
    }
    if (line.startsWith('|') && lines[index + 1]?.match(/^\|\s*:?-+/)) {
      flushParagraph();
      const rows = [];
      while (index < lines.length && lines[index].startsWith('|')) rows.push(lines[index++]);
      blocks.push(tableMarkup(rows));
      continue;
    }
    if (/^\s*[-*+]\s+/.test(line) || /^\s*\d+\.\s+/.test(line)) {
      flushParagraph();
      const ordered = /^\s*\d+\.\s+/.test(line);
      const items = [];
      while (index < lines.length && (ordered ? /^\s*\d+\.\s+/.test(lines[index]) : /^\s*[-*+]\s+/.test(lines[index]))) {
        items.push(lines[index].replace(ordered ? /^\s*\d+\.\s+/ : /^\s*[-*+]\s+/, ''));
        index += 1;
      }
      blocks.push(`<${ordered ? 'ol' : 'ul'}>${items.map(item => listItemMarkup(item)).join('')}</${ordered ? 'ol' : 'ul'}>`);
      continue;
    }
    paragraph.push(line.trim());
    index += 1;
  }
  flushParagraph();
  return { headings, html: blocks.join('\n') };
}

function tocMarkup(headings) {
  const items = headings.filter(item => item.level > 1).map(item =>
    `<li class="manual-toc-level-${item.level}"><a href="#/manual/${encodeURIComponent(item.id)}" data-manual-id="${item.id}">${escapeHtml(item.title)}</a></li>`);
  return `<ul>${items.join('')}</ul>`;
}

function tableMarkup(lines) {
  const split = line => line.slice(1, -1).split('|').map(value => value.trim());
  const headers = split(lines[0]);
  const body = lines.slice(2).map(split);
  return `<div class="manual-table"><table><thead><tr>${headers.map(value => `<th>${inlineMarkdown(value)}</th>`).join('')}</tr></thead>
    <tbody>${body.map(row => `<tr>${row.map(value => `<td>${inlineMarkdown(value)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}

function listItemMarkup(value) {
  const task = value.match(/^\[([ xX])\]\s*(.*)$/);
  return task ? `<li class="manual-task"><span aria-hidden="true">${task[1] === ' ' ? '□' : '☑'}</span>${inlineMarkdown(task[2])}</li>`
    : `<li>${inlineMarkdown(value)}</li>`;
}

function inlineMarkdown(value) {
  const placeholders = [];
  let html = escapeHtml(String(value));
  html = html.replace(/`([^`]+)`/g, (_, text) => {
    const token = `\u0000${placeholders.length}\u0000`;
    placeholders.push(`<code>${text}</code>`);
    return token;
  });
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>');
  return html.replace(/\u0000(\d+)\u0000/g, (_, token) => placeholders[Number(token)]);
}

function plainText(value) {
  return String(value).replace(/[`*_]/g, '').trim();
}

function uniqueSlug(title, headings) {
  const base = title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'section';
  const stable = `manual-${base}`;
  const matches = headings.filter(item => item.id === stable || item.id.startsWith(`${stable}-`)).length;
  return matches ? `${stable}-${matches + 1}` : stable;
}
