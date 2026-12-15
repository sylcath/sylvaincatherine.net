/* Phones: fold the book-site menu behind a "Menu" button (styles in livre.css, max-width 640px).
   Loaded right after the header so the menu is folded before the page shows. Without
   JavaScript the full menu stays visible. */
(function () {
  var header = document.querySelector('header.site');
  var nav = header && header.querySelector('nav.main');
  if (!nav) return;
  var labels = /^en/i.test(document.documentElement.lang) ? ['Menu', 'Close'] : ['Menu', 'Fermer'];
  nav.id = nav.id || 'nav-main';
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'menu-btn';
  btn.setAttribute('aria-controls', nav.id);
  btn.innerHTML = '<span class="bars" aria-hidden="true"></span><span class="lbl"></span>';
  var lbl = btn.querySelector('.lbl');
  function set(open) {
    header.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    lbl.textContent = labels[open ? 1 : 0];
  }
  set(false);
  btn.addEventListener('click', function () { set(!header.classList.contains('open')); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && header.classList.contains('open')) { set(false); btn.focus(); }
  });
  document.addEventListener('click', function (e) {
    if (header.classList.contains('open') && !header.contains(e.target)) set(false);
  });
  nav.parentNode.insertBefore(btn, nav);
  header.classList.add('has-menu');
})();
