// Small standalone controller for the exported HTML; no framework required.
(() => {
  const toggle = document.getElementById('vertical-menu-toggle');
  const sidebar = document.querySelector('.vertical-menu');
  if (!toggle || !sidebar) return;

  const body = document.body;
  const desktop = window.matchMedia('(min-width: 992px)');
  const overlay = document.querySelector('.rightbar-overlay');
  let collapsed = body.classList.contains('vertical-collpsed');

  const update = () => {
    const expanded = desktop.matches ? !collapsed : body.classList.contains('sidebar-enable');
    body.classList.toggle('vertical-collpsed', desktop.matches && collapsed);
    toggle.setAttribute('aria-expanded', String(expanded));
    toggle.setAttribute('aria-label', expanded ? 'Contraer menú lateral' : 'Expandir menú lateral');
  };

  const closeMobile = (restoreFocus = false) => {
    body.classList.remove('sidebar-enable');
    update();
    if (restoreFocus) toggle.focus();
  };

  toggle.setAttribute('aria-controls', 'side-menu');
  toggle.addEventListener('click', () => {
    if (desktop.matches) collapsed = !collapsed;
    else body.classList.toggle('sidebar-enable');
    update();
  });

  sidebar.querySelectorAll('.sidebar-toggle-link').forEach((trigger, index) => {
    const submenu = trigger.nextElementSibling;
    if (!submenu?.classList.contains('sidebar-submenu')) return;
    submenu.id ||= `theme-sidebar-group-${index + 1}`;
    trigger.setAttribute('href', `#${submenu.id}`);
    trigger.setAttribute('role', 'button');
    trigger.setAttribute('aria-controls', submenu.id);

    const setExpanded = expanded => {
      trigger.setAttribute('aria-expanded', String(expanded));
      submenu.setAttribute('aria-expanded', String(expanded));
      submenu.classList.toggle('sidebar-submenu-open', expanded);
      trigger.parentElement.classList.toggle('mm-active', expanded);
    };
    setExpanded(submenu.classList.contains('sidebar-submenu-open'));
    trigger.addEventListener('click', event => {
      event.preventDefault();
      setExpanded(trigger.getAttribute('aria-expanded') !== 'true');
    });
    trigger.addEventListener('keydown', event => {
      if (event.key === ' ') {
        event.preventDefault();
        trigger.click();
      }
    });
  });

  sidebar.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (!desktop.matches && link && !link.classList.contains('sidebar-toggle-link')) closeMobile();
  });
  overlay?.addEventListener('click', () => closeMobile(true));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !desktop.matches && body.classList.contains('sidebar-enable')) closeMobile(true);
  });
  desktop.addEventListener('change', () => closeMobile());
  update();
})();
