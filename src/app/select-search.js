const searchableOptionCount = 8;
const components = new WeakMap();
let activeComponent;
let globalDismissBound = false;
let componentId = 0;

export function observeSelectSearch(root) {
  enhanceSelectSearch(root);
  if (!globalDismissBound) {
    globalDismissBound = true;
    document.addEventListener('click', event => {
      if (activeComponent && !activeComponent.wrapper.contains(event.target)) activeComponent.close();
    });
  }
  const observer = new MutationObserver(mutations => {
    const changedSelects = mutations.some(mutation => {
      if (mutation.target.matches?.('select')) return true;
      return [...mutation.addedNodes].some(node => {
        if (!(node instanceof Element) || node.closest('.searchable-select')) return false;
        return node.matches('select') || Boolean(node.querySelector('select'));
      });
    });
    if (changedSelects) enhanceSelectSearch(root);
  });
  observer.observe(root, { childList: true, subtree: true });
  return observer;
}

export function enhanceSelectSearch(root) {
  const selects = root.matches?.('select') ? [root] : [...root.querySelectorAll('select')];
  selects.forEach(select => {
    if (select.dataset.selectSearchExternal !== undefined) return;
    const component = components.get(select);
    if (component) {
      component.sync();
      return;
    }
    if (select.options.length >= searchableOptionCount) createComponent(select);
  });
}

function createComponent(select) {
  const id = `select-options-${++componentId}`;
  const name = select.getAttribute('aria-label') || select.labels?.[0]?.childNodes[0]?.textContent?.trim()
    || select.labels?.[0]?.textContent?.trim() || select.name || 'options';
  const wrapper = document.createElement('div');
  const trigger = document.createElement('button');
  const panel = document.createElement('div');
  const search = document.createElement('input');
  const options = document.createElement('div');
  const empty = document.createElement('div');

  wrapper.className = 'searchable-select';
  trigger.className = 'select-trigger';
  trigger.type = 'button';
  trigger.setAttribute('role', 'combobox');
  trigger.setAttribute('aria-label', name);
  trigger.setAttribute('aria-controls', id);
  trigger.setAttribute('aria-expanded', 'false');
  panel.className = 'select-popup';
  panel.id = id;
  panel.hidden = true;
  search.className = 'select-search';
  search.type = 'search';
  search.placeholder = 'Search options';
  search.setAttribute('aria-label', `Search ${name.toLowerCase()}`);
  options.className = 'select-options';
  options.setAttribute('role', 'listbox');
  options.setAttribute('aria-label', name);
  empty.className = 'select-search-empty';
  empty.hidden = true;
  empty.setAttribute('role', 'status');
  empty.textContent = 'No options match your search.';

  select.before(wrapper);
  select.classList.add('select-native');
  select.tabIndex = -1;
  select.setAttribute('aria-hidden', 'true');
  wrapper.append(trigger, select, panel);
  panel.append(search, options, empty);

  let highlighted = -1;
  const open = () => {
    activeComponent?.close();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    activeComponent = component;
    search.value = '';
    filter();
    requestAnimationFrame(() => search.focus());
  };
  const close = () => {
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (activeComponent?.wrapper === wrapper) activeComponent = undefined;
  };
  const sync = () => {
    const current = select.selectedOptions[0]?.textContent || select.options[0]?.textContent || 'Choose an option';
    trigger.innerHTML = `<span>${escapeHtml(current)}</span><span aria-hidden="true">⌄</span>`;
    options.replaceChildren(...[...select.options].map((option, index) => {
      const item = document.createElement('div');
      item.className = 'select-option';
      item.dataset.optionIndex = String(index);
      item.dataset.search = option.textContent.toLocaleLowerCase();
      item.textContent = option.textContent;
      item.setAttribute('role', 'option');
      item.setAttribute('aria-selected', String(option.selected));
      if (option.disabled) item.setAttribute('aria-disabled', 'true');
      return item;
    }));
    filter();
  };
  const filter = () => {
    const query = search.value.trim().toLocaleLowerCase();
    let visible = 0;
    [...options.children].forEach(item => {
      item.hidden = !item.dataset.search.includes(query);
      if (!item.hidden) visible += 1;
    });
    empty.hidden = Boolean(visible);
    highlighted = -1;
    updateHighlight();
  };
  const updateHighlight = () => {
    const visible = [...options.children].filter(item => !item.hidden && item.getAttribute('aria-disabled') !== 'true');
    [...options.children].forEach(item => item.classList.remove('highlighted'));
    if (highlighted >= 0) {
      visible[highlighted]?.classList.add('highlighted');
      visible[highlighted]?.scrollIntoView({ block: 'nearest' });
    }
  };
  const choose = item => {
    if (!item || item.getAttribute('aria-disabled') === 'true') return;
    const option = select.options[Number(item.dataset.optionIndex)];
    if (!option) return;
    select.value = option.value;
    select.dispatchEvent(new Event('change', { bubbles: true }));
    close();
    trigger.focus();
  };

  trigger.addEventListener('click', () => panel.hidden ? open() : close());
  const component = { close, wrapper };
  trigger.addEventListener('keydown', event => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      open();
    }
  });
  search.addEventListener('input', filter);
  search.addEventListener('keydown', event => {
    const visible = [...options.children].filter(item => !item.hidden && item.getAttribute('aria-disabled') !== 'true');
    if (event.key === 'ArrowDown') highlighted = Math.min(highlighted + 1, visible.length - 1);
    else if (event.key === 'ArrowUp') highlighted = Math.max(highlighted - 1, 0);
    else if (event.key === 'Enter' && visible[highlighted]) {
      event.preventDefault();
      choose(visible[highlighted]);
      return;
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
      trigger.focus();
      return;
    } else return;
    event.preventDefault();
    updateHighlight();
  });
  options.addEventListener('click', event => choose(event.target.closest('[data-option-index]')));
  select.addEventListener('change', sync);
  components.set(select, { sync });
  sync();
}

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;'
  })[character]);
}
