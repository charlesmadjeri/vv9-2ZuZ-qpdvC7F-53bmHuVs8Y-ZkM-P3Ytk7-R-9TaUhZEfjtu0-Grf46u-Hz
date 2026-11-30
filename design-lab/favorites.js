{
  const storageKey = 'design-lab-favorites';

  const isEntry = (entry) =>
    typeof entry?.name === 'string' &&
    typeof entry.ids === 'object' &&
    entry.ids !== null;

  const seedOf = (text) =>
    [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 0);

  window.designLabFavoriteStore = (axes, words) => {
    let memory = [];
    let unsaved = false;

    function load() {
      if (unsaved) return memory;
      try {
        const saved = JSON.parse(localStorage.getItem(storageKey));
        return Array.isArray(saved) ? saved : [];
      } catch {
        return memory;
      }
    }

    function save(entries) {
      memory = entries;
      try {
        localStorage.setItem(storageKey, JSON.stringify(entries));
        unsaved = false;
      } catch {
        unsaved = true;
      }
    }

    const resolve = (entry) =>
      Object.fromEntries(
        axes.map((axis) => {
          const id = entry.ids[axis.key];
          const known = axis.options.some((option) => option.id === id);
          return [axis.key, known ? id : axis.options[0].id];
        }),
      );

    function matches(entry, state) {
      if (!isEntry(entry)) return false;
      const resolved = resolve(entry);
      return axes.every((axis) => resolved[axis.key] === state[axis.key]);
    }

    function nameFor(state, entries) {
      const taken = new Set(entries.map((entry) => entry?.name));
      const { nouns, epithets } = words;
      const total = nouns.length * epithets.length;
      const seed = seedOf(axes.map((axis) => state[axis.key]).join('|'));
      for (let step = 0; ; step += 1) {
        const index = (seed + step) % total;
        const epithet = epithets[Math.floor(index / nouns.length)];
        const base = `${nouns[index % nouns.length]} ${epithet}`;
        const round = Math.floor(step / total);
        const name = round ? `${base} ${round + 1}` : base;
        if (!taken.has(name)) return name;
      }
    }

    const list = () =>
      load()
        .filter(isEntry)
        .map((entry) => ({ name: entry.name, state: resolve(entry) }));

    const find = (state) => load().find((entry) => matches(entry, state));

    function toggle(state) {
      const entries = load();
      const found = entries.find((entry) => matches(entry, state));
      if (found) {
        save(entries.filter((entry) => entry !== found));
        return { name: found.name, added: false };
      }
      const name = nameFor(state, entries);
      save([...entries, { name, ids: { ...state } }]);
      return { name, added: true };
    }

    return { list, find, toggle };
  };
}

{
  window.designLabFavorites = (root, lab, { show, sync }) => {
    const store = window.designLabFavoriteStore(lab.axes, lab.favoriteNames);
    const star = root.querySelector('[data-lab-favorite]');
    const mark = root.querySelector('[data-lab-star]');
    const picker = root.querySelector('[data-lab-favorites]');
    const status = root.querySelector('[data-lab-status]');
    const placeholder = picker.options[0];

    function refresh(state) {
      const options = store.list().map(({ name }) => {
        const option = document.createElement('option');
        option.value = name;
        option.textContent = name;
        return option;
      });
      picker.replaceChildren(placeholder, ...options);
      const name = store.find(state)?.name;
      picker.value = name ?? '';
      star.setAttribute('aria-pressed', String(Boolean(name)));
      mark.textContent = name ? '★' : '☆';
      return name;
    }

    star.addEventListener('click', () => {
      const { name, added } = store.toggle(lab.read());
      const { favoriteAdded, favoriteRemoved } = root.dataset;
      sync();
      status.textContent = `${added ? favoriteAdded : favoriteRemoved}: ${name}`;
    });

    picker.addEventListener('change', () => {
      const favorite = store.list().find(({ name }) => name === picker.value);
      if (favorite) {
        const message = `${root.dataset.favoriteApplied}: ${favorite.name}`;
        show(favorite.state, message);
      }
    });

    return { refresh };
  };
}
