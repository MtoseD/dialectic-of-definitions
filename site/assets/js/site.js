// Everything here is an addition: without JavaScript every page can be read,
// the index and all links work. This adds the day / night button, the entry
// language switch, copying the citation, the print date, and the search and
// filters on the start page. Two choices are kept in the browser's storage,
// never sent anywhere: the site language and day or night.

(() => {
  const root = document.documentElement;

  const store = {
    get(key) {
      try { return localStorage.getItem(key); } catch { return null; }
    },
    set(key, value) {
      try { localStorage.setItem(key, value); } catch { /* storage blocked */ }
    },
  };

  const announce = (text) => {
    const region = document.getElementById('announce');
    if (!region) return;
    region.textContent = '';
    setTimeout(() => { region.textContent = text; }, 100);
  };

  // ------------------------------------------------------------ day, night

  const darkQuery = matchMedia('(prefers-color-scheme: dark)');
  const effectiveTheme = () => root.dataset.theme || (darkQuery.matches ? 'dark' : 'light');

  const renderThemeButtons = () => {
    for (const button of document.querySelectorAll('.theme-toggle')) {
      const label = effectiveTheme() === 'dark' ? button.dataset.labelDay : button.dataset.labelNight;
      button.querySelector('.theme-label').textContent = label;
    }
  };

  document.addEventListener('click', (event) => {
    if (!event.target.closest('.theme-toggle')) return;
    const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
    root.dataset.theme = next;
    store.set('dod-theme', next);
    renderThemeButtons();
  });
  darkQuery.addEventListener('change', renderThemeButtons);
  renderThemeButtons();

  // ------------------------------------------------------- site language

  document.addEventListener('click', (event) => {
    const link = event.target.closest('a[data-set-lang]');
    if (link) store.set('dod-lang', link.dataset.setLang);
  });

  // ------------------------------------------------------ entry language

  const entry = document.querySelector('.entry[data-bilingual]');
  if (entry) {
    const buttons = [...entry.querySelectorAll('[data-entry]')];
    for (const button of buttons) {
      button.addEventListener('click', () => {
        entry.dataset.show = button.dataset.entry;
        for (const other of buttons) other.setAttribute('aria-pressed', String(other === button));
      });
    }
  }

  // ---------------------------------------------------------- citations

  for (const button of document.querySelectorAll('[data-copy]')) {
    const label = button.textContent;
    let timer;
    button.addEventListener('click', async () => {
      const ref = button.closest('.citation').querySelector('.cite-ref');
      try {
        await navigator.clipboard.writeText(ref.textContent.trim());
        button.textContent = button.dataset.copied;
        announce(button.dataset.copied);
        clearTimeout(timer);
        timer = setTimeout(() => { button.textContent = label; }, 2500);
      } catch {
        // No clipboard access: select the text so it can be copied by hand.
        const range = document.createRange();
        range.selectNodeContents(ref);
        const selection = getSelection();
        selection.removeAllRanges();
        selection.addRange(range);
      }
    });
  }

  // -------------------------------------------------------------- print

  const printed = document.querySelector('.printed');
  if (printed) {
    window.addEventListener('beforeprint', () => {
      const date = new Intl.DateTimeFormat(printed.dataset.locale, {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date());
      printed.textContent = `${printed.dataset.label} ${date}`;
    });
  }

  // ------------------------------------------------ index, filters, search

  const section = document.querySelector('.terms[data-lang]');
  if (section) initIndex(section);

  // The same rule as searchNormalize in lib/text.js: case and accents don't
  // matter, ae/oe/ue count as a/o/u and ß as ss.
  function normalize(text) {
    return text
      .toLowerCase()
      .replace(/ß/g, 'ss')
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replace(/ae/g, 'a')
      .replace(/oe/g, 'o')
      .replace(/ue/g, 'u')
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim();
  }

  function initIndex(section) {
    const items = [...section.querySelectorAll('.groups li[data-term]')];
    const position = new Map(items.map((item, i) => [item.dataset.term, i]));
    const groups = [...section.querySelectorAll('.group')];
    const letters = [...section.querySelectorAll('.az a')];
    const status = section.querySelector('.results-status');
    const results = section.querySelector('.results');
    const buttons = [...section.querySelectorAll('[data-filter]')];
    const input = document.getElementById('search-input');
    const params = { kind: section.dataset.kindParam, language: section.dataset.languageParam };
    const state = { kind: '', language: '', query: '' };

    // A filtered index can be linked: ?art=einwand&sprache=de
    const url = new URL(location.href);
    for (const name of Object.keys(params)) {
      const value = url.searchParams.get(params[name]);
      const button = value && buttons.find((b) => b.dataset.filter === name && b.dataset.param === value);
      if (button) state[name] = button.dataset.value;
    }

    let index = null;
    let loading = null;
    const loadIndex = () => {
      loading ??= fetch(input.dataset.index)
        .then((response) => (response.ok ? response.json() : Promise.reject(response.status)))
        .then((data) => { index = data; })
        .catch(() => { loading = null; });
      return loading;
    };

    const passes = (item) =>
      (!state.kind || item.dataset.kind === state.kind) &&
      (!state.language || item.dataset.langs.split(' ').includes(state.language));

    // Title matches first, then text matches, each in index order.
    const search = () => {
      const words = normalize(state.query).split(' ').filter(Boolean);
      if (!words.length || !index) return null;
      const hits = [];
      for (const entry of index) {
        if (!position.has(entry.f)) continue;
        const inTitle = words.every((w) => entry.t.includes(w));
        if (inTitle || words.every((w) => entry.t.includes(w) || entry.x.includes(w))) {
          hits.push({ folder: entry.f, title: inTitle });
        }
      }
      return hits.sort((a, b) => b.title - a.title || position.get(a.folder) - position.get(b.folder));
    };

    let statusTimer;
    const setStatus = (text) => {
      clearTimeout(statusTimer);
      statusTimer = setTimeout(() => { status.textContent = text; }, text ? 400 : 0);
    };
    const countText = (n) =>
      n === 0 ? section.dataset.zero : n === 1 ? section.dataset.one : section.dataset.many.replace('{n}', n);

    const updateAddress = () => {
      const next = new URL(location.href);
      for (const name of Object.keys(params)) {
        const button = buttons.find((b) => b.dataset.filter === name && b.dataset.value === state[name]);
        if (state[name] && button) next.searchParams.set(params[name], button.dataset.param);
        else next.searchParams.delete(params[name]);
      }
      if (next.href !== location.href) history.replaceState(history.state, '', next);
    };

    const render = () => {
      for (const button of buttons) {
        button.setAttribute('aria-pressed', String(state[button.dataset.filter] === button.dataset.value));
      }
      const hits = state.query.trim() ? search() : null;
      section.classList.toggle('searching', Boolean(hits));
      let count = 0;
      if (hits) {
        const shown = hits.map((hit) => items[position.get(hit.folder)]).filter(passes);
        results.replaceChildren(...shown.map((item) => item.cloneNode(true)));
        results.hidden = false;
        count = shown.length;
      } else {
        results.hidden = true;
        results.replaceChildren();
        for (const item of items) {
          item.hidden = !passes(item);
          if (!item.hidden) count += 1;
        }
        for (const group of groups) group.hidden = !group.querySelector('li:not([hidden])');
        for (const link of letters) {
          const target = link.dataset.href ?? link.getAttribute('href');
          link.dataset.href = target;
          const off = section.querySelector(target)?.hidden;
          link.classList.toggle('off', Boolean(off));
          if (off) {
            link.removeAttribute('href');
            link.setAttribute('aria-disabled', 'true');
          } else {
            link.setAttribute('href', target);
            link.removeAttribute('aria-disabled');
          }
        }
      }
      setStatus(hits || state.kind || state.language ? countText(count) : '');
      updateAddress();
    };

    for (const button of buttons) {
      button.addEventListener('click', () => {
        state[button.dataset.filter] = button.dataset.value;
        render();
      });
    }

    if (input) {
      input.addEventListener('focus', loadIndex, { once: true });
      input.addEventListener('input', async () => {
        state.query = input.value;
        if (!index) await loadIndex();
        if (state.query === input.value) render();
      });
      const focusOnHash = () => {
        if (location.hash === `#${input.closest('section').id}`) input.focus();
      };
      window.addEventListener('hashchange', focusOnHash);
      focusOnHash();
    }

    if (state.kind || state.language) render();
  }
})();
