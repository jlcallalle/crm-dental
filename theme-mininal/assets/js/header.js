// User dropdown for the static theme; uses the existing Bootstrap styles.
(() => {
  const trigger = document.getElementById('page-header-user-dropdown');
  const menu = trigger?.nextElementSibling;
  if (!menu?.classList.contains('dropdown-menu')) return;
  const dropdown = trigger.parentElement;
  menu.id ||= 'page-header-user-menu';
  menu.setAttribute('aria-labelledby', trigger.id);
  trigger.setAttribute('aria-controls', menu.id);

  const isOpen = () => trigger.getAttribute('aria-expanded') === 'true';
  const items = () => [...menu.querySelectorAll('a.dropdown-item, button.dropdown-item')]
    .filter(item => !item.disabled && !item.classList.contains('disabled'));
  const setOpen = (open, restoreFocus = false) => {
    trigger.setAttribute('aria-expanded', String(open));
    menu.classList.toggle('show', open);
    if (restoreFocus) trigger.focus();
  };

  trigger.addEventListener('click', () => setOpen(!isOpen()));
  trigger.addEventListener('keydown', event => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    setOpen(true);
    const options = items();
    (event.key === 'ArrowDown' ? options[0] : options.at(-1))?.focus();
  });
  dropdown.addEventListener('keydown', event => {
    if (!isOpen()) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      setOpen(false, true);
      return;
    }
    if (!menu.contains(event.target)) return;
    const options = items();
    if (!options.length) return;
    let index = options.indexOf(event.target);
    if (event.key === 'ArrowDown') index = (index + 1) % options.length;
    else if (event.key === 'ArrowUp') index = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') index = 0;
    else if (event.key === 'End') index = options.length - 1;
    else return;
    event.preventDefault();
    options[index].focus();
  });
  menu.addEventListener('click', event => {
    if (event.target.closest('.dropdown-item')) setOpen(false, true);
  });
  document.addEventListener('click', event => {
    if (!dropdown.contains(event.target)) setOpen(false);
  });
  document.addEventListener('focusin', event => {
    if (!dropdown.contains(event.target)) setOpen(false);
  });
  setOpen(false);
})();
