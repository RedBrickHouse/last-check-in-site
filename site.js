(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  // The four query URLs share one document. Publish the selected canonical only.
  const canonical = document.createElement('link');
  canonical.rel = 'canonical';
  const menu = $('#menu');
  let hoverSection;

  // The shared root is Korean even after a previous visit in another language.
  function initial() {
    const query = new URLSearchParams(location.search).get('lang');
    return Object.hasOwn(copy, query) ? query : 'ko';
  }

  function applyLanguage(code, updateURL = false) {
    if (updateURL) {
      const next = new URL(location.href);
      if (code === 'ko') next.searchParams.delete('lang');
      else next.searchParams.set('lang', code);
      try { history.replaceState(null, '', next) }
      catch { location.replace(next.href); return }
    }
    const t = copy[code];
    try { localStorage.setItem('last_check_in_lang', code) } catch {}
    const htmlLang = code === 'zh' ? 'zh-Hans' : code;
    document.documentElement.lang = htmlLang;
    document.title = t.title;
    const pageURL = $('link[hreflang="' + htmlLang + '"]').href;
    canonical.href = pageURL;
    if (!canonical.isConnected) document.head.append(canonical);
    $('meta[property="og:url"]').content = pageURL;
    for (const key of ['title','description']) {
      $('meta[property="og:' + key + '"]').content = t[key];
      $('meta[name="twitter:' + key + '"]').content = t[key];
    }
    $('meta[name=description]').content = t.description;
    $('meta[property="og:locale"]').content = t.locale;
    $('meta[property="og:site_name"]').content = t.name;
    const schema = $('script[type="application/ld+json"]');
    const site = JSON.parse(schema.textContent);
    site.name = t.name;
    site.alternateName = ['라스트 체크인', '라스트체크인', 'LAST CHECK-IN'].filter(name => name !== t.name);
    site.url = pageURL;
    site.inLanguage = htmlLang;
    site.description = site.about.description = t.description;
    site.about.name = t.name;
    site.about.genre = t.genre.split(/ [·×] /);
    schema.textContent = JSON.stringify(site);
    const logo = $('#title img');
    logo.src = 'assets/neon-' + code + '.png';
    logo.alt = code === 'en' ? t.name : t.name + ' | LAST CHECK-IN';
    all('[data-copy]').forEach(el => el.textContent = t[el.dataset.copy]);
    // Keep each genre together on small screens.
    const genre = $('.genre span');
    const [action, sign, hotel] = t.genre.split(/ ([·×]) /);
    const second = document.createElement('span');
    second.textContent = hotel;
    genre.replaceChildren(action + ' ' + sign + ' ', second);
    all('[data-label]').forEach(el => el.setAttribute('aria-label', t[el.dataset.label]));
    all('[data-lang]').forEach(el => el.setAttribute('aria-pressed', el.dataset.lang === code));
    highlight();
  }

  all('[data-lang]').forEach(button => {
    button.addEventListener('click', () => applyLanguage(button.dataset.lang, true));
  });

  function showMenu(open) {
    $('#links').classList.toggle('open', open);
    menu.setAttribute('aria-expanded', open);
  }
  menu.addEventListener('click', event => {
    const opening = menu.getAttribute('aria-expanded') !== 'true';
    showMenu(opening);
    if (opening && event.detail === 0) $('#links a').focus({preventScroll:true});
  });
  document.addEventListener('click', event => {
    if (!menu.contains(event.target)) showMenu(false);
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && menu.getAttribute('aria-expanded') === 'true') {
      showMenu(false);
      menu.focus();
    }
  });
  document.addEventListener('focusin', event => {
    if (!event.target.closest('header')) showMenu(false);
  });
  matchMedia('(max-width:900px)').addEventListener('change', () => showMenu(false));

  const sections = [$('#story'),$('#hotel'),$('#info')];
  function highlight() {
    const here = sections.filter(el => el.getBoundingClientRect().top < innerHeight * .42).pop();
    const active = Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 1 ? 'info' : here?.id;
    if (active === hoverSection) return;
    hoverSection = active;
    all('nav a').forEach(a => {
      if (a.hash === '#' + active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  addEventListener('scroll', highlight, { passive: true });
  addEventListener('resize', highlight);
  addEventListener('popstate', () => applyLanguage(initial()));
  applyLanguage(initial());
})();
