(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  // The four query URLs share one document. Publish the selected canonical only.
  const canonical = document.createElement('link');
  canonical.rel = 'canonical';
  const menu = $('#menu');
  const call = $('#call');
  const lift = $('.lift');
  const floors = all('[data-floor]');
  const stops = all('#floors a');
  const pages = all('#links a');
  const header = $('header');
  let lang, active, scheduled = false;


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
      try { history.replaceState(history.state, '', next) }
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
    all('[data-alt]').forEach(el => el.alt = t[el.dataset.alt]);
    all('[data-copy]').forEach(el => el.textContent = t[el.dataset.copy]);
    all('[data-label]').forEach(el => el.setAttribute('aria-label', t[el.dataset.label]));
    all('[data-lang]').forEach(el => el.setAttribute('aria-pressed', el.dataset.lang === code));
    lang = code;
    indicate(currentFloor(), true);
  }

  // Native fragment links keep browser history and scroll restoration intact.
  // The indicator only observes the viewport. Scrolling never writes to the URL.
  function currentFloor() {
    const bar = header.getBoundingClientRect().bottom;
    const line = bar + (innerHeight - bar) * .42;
    if (scrollY + innerHeight >= document.documentElement.scrollHeight - 1) return floors.at(-1);
    return floors.filter(f => f.getBoundingClientRect().top <= line).pop() || floors[0];
  }
  function indicate(floor, force = false) {
    if (!force && floor === active) return;
    active = floor;
    // A landscape phone can show less than half a chapter at a time.
    // Warm the following stop while the visitor reads this one.
    if (floor !== floors[0]) loadFloor(floor.nextElementSibling);
    const i = floor.dataset.floor;
    const t = copy[lang];
    const chapter = i >= 4 ? '#hotel' : i >= 2 ? '#story' : '#top';
    all('.level').forEach(e => e.textContent = t['number' + i]);
    all('.room-name').forEach(e => e.textContent = t['room' + i]);
    call.setAttribute('aria-label', t.selectFloor + ', ' + t['floor' + i]);
    for (const a of [...stops, ...pages]) {
      if (a.hash === (stops.includes(a) ? '#' + floor.id : chapter)) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    }
  }
  // A chosen destination stays aligned through orientation changes. Once a
  // visitor scrolls away, remember their reading position on this history entry.
  const root = document.documentElement;
  const fragment = () => floors.find(f => '#' + f.id === location.hash);
  const saved = () => history.state?.reading?.at === location.hash ? history.state.reading : null;
  let destination = saved() ? null : fragment();
  let travelling = null;
  let restoring = true;
  let scheduledRestore = 0;
  let lastWidth = innerWidth, lastHeight = innerHeight;

  function origin(floor) {
    const bar = floor === floors[0] ? 0 : header.getBoundingClientRect().bottom;
    return Math.round(scrollY + floor.getBoundingClientRect().top - bar);
  }
  function atDestination() {
    return destination && Math.abs(scrollY - Math.min(origin(destination), root.scrollHeight - innerHeight)) < 2;
  }
  function saveReading() {
    if (destination || restoring || !fragment()) return;
    const floor = currentFloor();
    const reading = {at:location.hash, id:floor.id, offset:Math.round(scrollY - origin(floor))};
    if (saved()?.id === reading.id && saved()?.offset === reading.offset) return;
    try { history.replaceState({...history.state,reading},'') } catch {}
  }
  function finishTravel() {
    travelling = null;
    root.classList.remove('travelling');
  }
  function restorePosition() {
    restoring = true;
    cancelAnimationFrame(scheduledRestore);
    scheduledRestore = requestAnimationFrame(() => {
      const reading = saved();
      const floor = destination || document.getElementById(reading?.id);
      if (floor) {
        loadFloor(floor);
        const y = origin(floor) + (destination ? 0 : reading.offset);
        scrollTo({top:y,behavior:'instant'});
      }
      lastWidth = innerWidth;
      lastHeight = innerHeight;
      restoring = false;
      indicate(currentFloor());
    });
  }
  function revisit() {
    if (initial() !== lang) applyLanguage(initial());
    if (travelling && travelling === fragment()) return;
    finishTravel();
    destination = saved() ? null : fragment();
    restorePosition();
  }
  function selectFloor(floor) {
    if (!floor) return;
    if (floor === fragment() && saved()) {
      try { history.replaceState({...history.state,reading:null},'') } catch {}
    }
    cancelAnimationFrame(scheduledRestore);
    restoring = false;
    destination = travelling = floor;
    loadFloor(floor);
    root.classList.add('travelling');
    queueIndicator();
  }
  function queueIndicator() {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      indicate(currentFloor());
      if (!destination || restoring) return;
      if (atDestination()) finishTravel();
      else if (!travelling && innerWidth === lastWidth && innerHeight === lastHeight) {
        destination = null;
        saveReading();
      }
    });
  }
  addEventListener('scroll', queueIndicator, {passive:true});
  addEventListener('scrollend', saveReading);
  addEventListener('pagehide', saveReading);
  addEventListener('resize', () => {
    if (destination) {
      finishTravel();
      restorePosition();
    } else {
      lastWidth = innerWidth;
      lastHeight = innerHeight;
      queueIndicator();
    }
  });
  addEventListener('pageshow', revisit);
  addEventListener('hashchange', revisit);
  addEventListener('popstate', revisit);
  // Native input always wins over an unfinished trip. Never cancel the input.
  function interrupt() {
    if (travelling || restoring) {
      cancelAnimationFrame(scheduledRestore);
      restoring = false;
      finishTravel();
      queueIndicator();
    }
  }
  addEventListener('wheel', interrupt, {passive:true});
  addEventListener('touchmove', interrupt, {passive:true});
  addEventListener('keydown', e => {
    if (!e.defaultPrevented && ['PageUp','PageDown','Home','End','ArrowUp','ArrowDown',' '].includes(e.key)) interrupt();
  });

  function toggle(control, open) {
    control.setAttribute('aria-expanded', open);
    $('#' + control.getAttribute('aria-controls')).classList.toggle('open', open);
  }
  function closePanels() {
    toggle(menu, false);
    toggle(call, false);
  }
  function disclosure(control, other) {
    control.addEventListener('click', e => {
      const show = control.getAttribute('aria-expanded') !== 'true';
      toggle(other, false);
      toggle(control, show);
      if (show && !e.detail) {
        const start = control === call ? $('#floors a[aria-current]') : $('#links a');
        start.focus({preventScroll:true});
        start.scrollIntoView({block:'nearest', behavior:'instant'});
      }
    });
  }
  disclosure(menu, call);
  disclosure(call, menu);
  document.addEventListener('click', event => {
    const a = event.target.closest('a[href^="#"]');
    if (a && !event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
      selectFloor(document.getElementById(a.hash.slice(1)));
      closePanels();
    } else if (!lift.contains(event.target) && !menu.contains(event.target)) closePanels();
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      const open = [call,menu].find(e => e.getAttribute('aria-expanded') === 'true');
      if (open) {
        closePanels();
        open.focus({preventScroll:true});
      }
    }
    const link = event.target.closest('#floors a');
    if (link && ['ArrowDown','ArrowUp','Home','End'].includes(event.key)) {
      const index = stops.indexOf(link);
      const next = {Home:0, End:stops.length-1, ArrowUp:index-1, ArrowDown:index+1}[event.key];
      event.preventDefault();
      stops[(next + stops.length) % stops.length].focus();
    }
  });
  document.addEventListener('focusin', e => {
    if (!lift.contains(e.target)) toggle(call, false);
    if (!e.target.closest('#links, #menu')) toggle(menu, false);
  });
  for (const query of ['(max-width:900px)','(min-width:1100px) and (min-height:620px) and (min-aspect-ratio:8/5)']) {
    matchMedia(query).addEventListener('change', closePanels);
  }

  all('[data-lang]').forEach(button => {
    button.addEventListener('click', () => {
      const here = currentFloor();
      const before = here.getBoundingClientRect().top;
      applyLanguage(button.dataset.lang, true);
      // Keep the same room in view if translated paragraphs change the height above it.
      const edge = here === floors[0] ? 0 : header.getBoundingClientRect().bottom;
      const offset = Math.abs(before - edge) < 4 ? edge : before;
      const top = Math.round(scrollY + here.getBoundingClientRect().top - offset);
      if (top !== scrollY) scrollTo({top,behavior:'instant'});
      indicate(currentFloor());
      closePanels();
    });
  });

  function loadFloor(floor) {
    const img = floor?.querySelector('img[data-src]');
    if (!img || img.hasAttribute('src')) return;
    const source = img.parentElement.querySelector('source[data-srcset]');
    if (source) source.srcset = source.dataset.srcset;
    img.src = img.dataset.src;
  }
  function nearby() {
    if (!('IntersectionObserver' in window)) return floors.forEach(loadFloor);
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        loadFloor(entry.target);
        observer.unobserve(entry.target);
      }
    }, {rootMargin:Math.min(760,Math.round(innerHeight * .77)) + 'px 0px'});
    floors.slice(1).forEach(floor => observer.observe(floor));
  }
  applyLanguage(initial());
  loadFloor(document.getElementById(location.hash.slice(1)));
  // Prioritise the selected lobby artwork. Preload the next scene after the first
  // paint or as soon as the browser begins moving to a different floor.
  let watching = false;
  function startWatching() {
    if (watching) return;
    watching = true;
    nearby();
  }
  addEventListener('scroll', startWatching, {once:true,passive:true});
  addEventListener('load', () => {
    queueIndicator();
    setTimeout(startWatching, 450);
  }, {once:true});
})();
