const lab = window.designLab;
const root = document.querySelector('[data-design-lab]');

if (lab && root) {
  const html = document.documentElement;
  const toggle = root.querySelector('[data-lab-toggle]');
  const panel = root.querySelector('[data-lab-panel]');
  const preset = root.querySelector('[data-lab-preset]');
  const exportBox = root.querySelector('[data-lab-export]');
  const pause = root.querySelector('[data-lab-pause]');
  const status = root.querySelector('[data-lab-status]');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const selects = lab.axes.map((axis) => ({
    axis,
    select: root.querySelector(`select[name="${axis.key}"]`),
  }));
  const favorites = window.designLabFavorites(root, lab, { show, sync });

  function sync() {
    const state = lab.read();
    for (const { axis, select } of selects) {
      select.value = axis.options.find((o) => o.id === state[axis.key]).number;
    }
    preset.value = lab.presetOf(state)?.number ?? '';
    exportBox.value = lab.exportText(state, favorites.refresh(state));
  }

  function show(state, message) {
    const change = () => {
      lab.apply(state);
      sync();
    };
    if (document.startViewTransition && !calm.matches) {
      document.startViewTransition(change);
    } else {
      change();
    }
    const url = new URL(location.href);
    url.search = lab.query(state).toString();
    history.replaceState(null, '', url);
    lab.remember(state);
    status.textContent = message;
  }

  function describe(select) {
    return `${select.labels[0].textContent}: ${select.selectedOptions[0].textContent}`;
  }

  function open(isOpen) {
    panel.hidden = !isOpen;
    toggle.setAttribute('aria-expanded', String(isOpen));
  }

  toggle.addEventListener('click', () => open(panel.hidden));
  root.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !panel.hidden) {
      open(false);
      toggle.focus();
    }
  });
  for (const { axis, select } of selects) {
    select.addEventListener('change', () => {
      const id = axis.options.find((o) => o.number === select.value).id;
      show({ ...lab.read(), [axis.key]: id }, describe(select));
    });
  }
  preset.addEventListener('change', () => {
    const design = lab.designs.find((d) => d.number === preset.value);
    if (design) show(lab.fromPreset(design), describe(preset));
  });
  root.querySelector('[data-lab-shuffle]').addEventListener('click', () => {
    const pick = (list) => list[Math.floor(Math.random() * list.length)];
    const state = Object.fromEntries(
      lab.axes.map((axis) => [axis.key, pick(axis.options).id]),
    );
    show(state, root.dataset.shuffled);
  });
  root.querySelector('[data-lab-reset]').addEventListener('click', () => {
    show(lab.firstState(), root.dataset.resetDone);
  });
  pause.addEventListener('change', () => {
    html.toggleAttribute('data-motion-paused', pause.checked);
  });
  root.querySelector('[data-lab-copy]').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(exportBox.value);
      status.textContent = root.dataset.copied;
    } catch {
      exportBox.select();
      status.textContent = root.dataset.copyFailed;
    }
  });

  lab.remember(lab.read());
  sync();
}
