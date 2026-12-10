const state = {
  navigation: null,
  articleIndex: [],
  currentArticle: null,
  searchItems: []
};

const app = document.getElementById('app');
const searchLayer = document.getElementById('search-layer');
const searchInput = document.getElementById('search-input');
const searchResults = document.getElementById('search-results');
const sideNav = document.getElementById('side-nav');

const escapeHtml = (value = '') => String(value).replace(/[&<>"']/g, char => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
})[char]);

function inlineText(value = '') {
  let safe = escapeHtml(value);
  safe = safe.replace(/\[\[([^\]|]+)\|([^\]]+)\]\]/g, (_, target, label) => {
    const cleanTarget = target.trim();
    if (!cleanTarget.startsWith('/') || cleanTarget.includes('javascript:')) return escapeHtml(label);
    return `<a href="#${escapeHtml(cleanTarget)}">${label}</a>`;
  });
  safe = safe.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  safe = safe.replace(/\n/g, '<br>');
  return safe;
}

function getSection(id) {
  const aliases = { terms: 'terms-tiers', tiers: 'terms-tiers' };
  const targetId = aliases[id] || id;
  return state.navigation.sections.find(section => section.id === targetId);
}

function findCategory(section, id) {
  return (section?.items || []).find(item => item.id === id);
}

function routePath() {
  const raw = location.hash.startsWith('#') ? location.hash.slice(1) : '/';
  return raw || '/';
}

function parseRoute() {
  const raw = routePath();
  const [path, anchor] = raw.split('#');
  const parts = path.split('/').filter(Boolean);
  return { type: parts[0] || 'home', id: parts[1] || '', parent: parts[2] || '', child: parts[3] || '', anchor: anchor || '' };
}

function setTitle(title) {
  document.title = `${title} — MLP:FiM ПЛ`;
}

function breadcrumb(items) {
  return `<nav class="breadcrumbs" aria-label="Хлебные крошки">${items.map((item, index) => {
    const separator = index ? '<span class="breadcrumb-separator">/</span>' : '';
    return `${separator}${item.href ? `<a href="#${escapeHtml(item.href)}">${escapeHtml(item.label)}</a>` : `<span>${escapeHtml(item.label)}</span>`}`;
  }).join('')}</nav>`;
}

function emptyState(message) {
  return `<div class="empty-state"><p>${escapeHtml(message)}</p></div>`;
}

function navCard({ title, href }) {
  return `<a class="nav-card" href="#${escapeHtml(href)}"><h3>${escapeHtml(title)}</h3></a>`;
}

function listCard({ title, href, count, demo, description }) {
  return `<a class="list-card" href="#${escapeHtml(href)}"><h3>${escapeHtml(title)}${demo ? ' <span class="demo-label">демо</span>' : ''}</h3>${count ? `<span class="card-count">${count}</span>` : ''}${description ? `<p>${escapeHtml(description)}</p>` : ''}</a>`;
}

function sectionOfRoute(route) {
  if (route.type === 'section' || route.type === 'category') return getSection(route.id)?.id || '';
  if (route.type === 'franchise') return 'powerscaling';
  if (route.type === 'article') return state.articleIndex.find(item => item.id === route.id)?.section || '';
  return '';
}

function renderHome() {
  setTitle('MLP:FiM ПЛ');
  const blocks = state.navigation.sections.map(section => {
    const links = section.kind === 'franchises'
      ? section.items.flatMap(f => f.categories.map(c => ({ title: c.title, href: `/category/${section.id}/${f.id}/${c.id}` })))
      : section.items.map(c => ({ title: c.title, href: `/category/${section.id}/${c.id}` }));
    const count = state.articleIndex.filter(article => article.section === section.id).length;
    return `<section class="home-block" data-sec="${escapeHtml(section.id)}">
      <a class="home-title" href="#/section/${escapeHtml(section.id)}">${escapeHtml(section.title)}</a>
      <p class="home-count">${count ? `Материалов: ${count}` : 'Материалов пока нет'}</p>
      <div class="chips">${links.map(link => `<a class="chip" href="#${escapeHtml(link.href)}">${escapeHtml(link.title)}</a>`).join('')}</div>
    </section>`;
  }).join('');
  app.innerHTML = `<h1 class="home-lede">Пауэрскейлинг по My Little Pony: ПЛ со сканами, днищи, термины и тиры ACFW</h1><div class="home-grid">${blocks}</div>`;
}

function renderSidebar() {
  sideNav.innerHTML = state.navigation.sections.map(section => {
    const subs = section.kind === 'franchises'
      ? section.items.map(f => `<a class="side-link side-franchise" href="#/franchise/${escapeHtml(f.id)}">${escapeHtml(f.title)}</a>${f.categories.map(c => `<a class="side-link side-sub" href="#/category/${escapeHtml(section.id)}/${escapeHtml(f.id)}/${escapeHtml(c.id)}">${escapeHtml(c.title)}</a>`).join('')}`).join('')
      : section.items.map(c => `<a class="side-link side-sub" href="#/category/${escapeHtml(section.id)}/${escapeHtml(c.id)}">${escapeHtml(c.title)}</a>`).join('');
    return `<div class="side-group" data-sec="${escapeHtml(section.id)}"><a class="side-link side-head" href="#/section/${escapeHtml(section.id)}">${escapeHtml(section.title)}</a>${subs}</div>`;
  }).join('');
}

function updateSidebar(route) {
  let path = routePath().split('#')[0];
  if (route.type === 'article') {
    const m = state.articleIndex.find(item => item.id === route.id);
    if (m) path = m.franchise ? `/category/${m.section}/${m.franchise}/${m.category}` : `/category/${m.section}/${m.category}`;
  }
  sideNav.querySelectorAll('.side-link').forEach(a => a.classList.toggle('is-active', a.getAttribute('href') === '#' + path));
}

function renderSection(sectionId) {
  const section = getSection(sectionId);
  if (!section) return renderNotFound();
  setTitle(section.title);
  const crumbs = breadcrumb([{ label: 'Главная', href: '/' }, { label: section.title }]);
  let itemsHtml = '';
  if (section.kind === 'franchises') {
    itemsHtml = section.items.map(item => navCard({ title: item.title, href: `/franchise/${item.id}`, icon: '✧' })).join('');
  } else {
    itemsHtml = section.items.map(item => {
      const count = state.articleIndex.filter(article => article.section === section.id && article.category === item.id).length;
      return listCard({ title: item.title, href: `/category/${section.id}/${item.id}`, count: count ? `${count}` : '' });
    }).join('');
  }
  app.innerHTML = `${crumbs}<header class="page-header"><h1>${escapeHtml(section.title)}</h1></header>
    ${section.kind === 'franchises' ? `<section class="card-grid">${itemsHtml}</section>` : `<section class="content-list">${itemsHtml}</section>`}`;
}

function renderFranchise(franchiseId) {
  const section = getSection('powerscaling');
  const franchise = (section?.items || []).find(item => item.id === franchiseId);
  if (!franchise) return renderNotFound();
  setTitle(franchise.title);
  const crumbs = breadcrumb([{ label: 'Главная', href: '/' }, { label: 'ПЛ', href: '/section/powerscaling' }, { label: franchise.title }]);
  const cards = franchise.categories.map(category => {
    const count = state.articleIndex.filter(article => article.section === 'powerscaling' && article.franchise === franchise.id && article.category === category.id).length;
    return listCard({ title: category.title, href: `/category/powerscaling/${franchise.id}/${category.id}`, count: count ? `${count}` : '' });
  }).join('');
  app.innerHTML = `${crumbs}<header class="page-header"><h1>${escapeHtml(franchise.title)}</h1></header><section class="content-list">${cards}</section>`;
}

function getCategoryFromRoute(route) {
  const section = getSection(route.id);
  if (!section) return null;
  if (section.id === 'powerscaling') {
    const franchise = (section.items || []).find(item => item.id === route.parent);
    const category = findCategory({ items: franchise?.categories || [] }, route.child);
    return franchise && category ? { section, franchise, category } : null;
  }
  const category = findCategory(section, route.parent);
  return category ? { section, category } : null;
}

function renderCategory(route) {
  const found = getCategoryFromRoute(route);
  if (!found) return renderNotFound();
  const { section, franchise, category } = found;
  const docs = state.articleIndex.filter(article => article.section === section.id && article.category === category.id && (!franchise || article.franchise === franchise.id));
  const crumbs = [{ label: 'Главная', href: '/' }, { label: section.title, href: `/section/${section.id}` }];
  if (franchise) crumbs.push({ label: franchise.title, href: `/franchise/${franchise.id}` });
  crumbs.push({ label: category.title });
  const docsHtml = docs.length
    ? docs.map(doc => listCard({ title: doc.title, description: doc.description, href: `/article/${doc.id}`, demo: doc.demo })).join('')
    : emptyState('Материалов пока нет');
  setTitle(category.title);
  app.innerHTML = `${breadcrumb(crumbs)}<header class="page-header"><h1>${escapeHtml(category.title)}</h1></header><section class="content-list">${docsHtml}</section>`;
}

function renderBlock(block) {
  if (block.type === 'heading') {
    return `<section class="article-block"><h2 id="${escapeHtml(block.id || '')}">${escapeHtml(block.text || '')}</h2></section>`;
  }
  if (block.type === 'paragraph') {
    return `<section class="article-block"><p>${inlineText(block.text || '')}</p></section>`;
  }
  if (block.type === 'scan') {
    const imageSrc = typeof block.src === 'string' && block.src.trim() && !block.src.trim().startsWith('javascript:') ? block.src.trim() : '';
    const media = imageSrc
      ? `<img class="scan-image" src="${escapeHtml(imageSrc)}" alt="${escapeHtml(block.alt || 'Скан источника')}" data-lightbox="${escapeHtml(imageSrc)}" data-caption="${escapeHtml(block.caption || '')}" loading="lazy">`
      : `<div class="scan-placeholder"><div class="scan-placeholder-symbol">▧</div><strong>Скан отсутствует</strong></div>`;
    return `<section class="article-block" id="${escapeHtml(block.id || '')}"><figure class="scan-figure">${media}<figcaption class="scan-caption">${escapeHtml(block.caption || '')}</figcaption>${block.source ? `<div class="scan-source">${escapeHtml(block.source)}</div>` : ''}</figure></section>`;
  }
  if (block.type === 'callout') {
    const tone = block.tone === 'warning' ? 'warning' : 'note';
    return `<section class="article-block"><div class="callout ${tone}"><h3>${escapeHtml(block.title || 'Примечание')}</h3><p>${inlineText(block.text || '')}</p></div></section>`;
  }
  if (block.type === 'list') {
    const items = (block.items || []).map(item => `<li>${inlineText(item)}</li>`).join('');
    return `<section class="article-block"><ul>${items}</ul></section>`;
  }
  if (block.type === 'quote') {
    return `<section class="article-block"><blockquote class="callout note"><p>${inlineText(block.text || '')}</p>${block.source ? `<div class="scan-source">${escapeHtml(block.source)}</div>` : ''}</blockquote></section>`;
  }
  return '';
}

async function renderArticle(articleId) {
  const meta = state.articleIndex.find(item => item.id === articleId);
  if (!meta) return renderNotFound();
  setTitle(meta.title);
  const response = await fetch(meta.file);
  if (!response.ok) throw new Error(`Не удалось загрузить статью: ${meta.file}`);
  const article = await response.json();
  state.currentArticle = article;
  const section = getSection(meta.section);
  const crumbs = [{ label: 'Главная', href: '/' }, { label: section?.title || meta.section, href: `/section/${meta.section}` }];
  if (meta.franchise) {
    const franchise = (section?.items || []).find(item => item.id === meta.franchise);
    if (franchise) crumbs.push({ label: franchise.title, href: `/franchise/${franchise.id}` });
  }
  const found = getCategoryFromRoute({ id: meta.section, parent: meta.franchise || meta.category, child: meta.franchise ? meta.category : '' });
  if (found) crumbs.push({ label: found.category.title, href: meta.section === 'powerscaling' ? `/category/${meta.section}/${meta.franchise}/${meta.category}` : `/category/${meta.section}/${meta.category}` });
  crumbs.push({ label: article.title });
  const headings = (article.blocks || []).filter(block => block.type === 'heading' && block.id);
  const toc = headings.length ? `<aside class="article-toc"><h3>Содержание</h3>${headings.map(block => `<a href="#/article/${article.id}#${encodeURIComponent(block.id)}">${escapeHtml(block.text)}</a>`).join('')}</aside>` : '';
  const blocks = (article.blocks || []).map(renderBlock).join('');
  const references = (article.references || []).length ? `<section class="references"><h2>Источники</h2><ol>${article.references.map(ref => `<li>${inlineText(ref)}</li>`).join('')}</ol></section>` : '';
  app.innerHTML = `${breadcrumb(crumbs)}<div class="article-layout"><article class="article-main">
      <header class="article-header">${article.status ? `<span class="demo-label">${escapeHtml(article.status)}</span>` : ''}<h1>${escapeHtml(article.title)}</h1>${article.subtitle ? `<p class="article-subtitle">${escapeHtml(article.subtitle)}</p>` : ''}<div class="article-meta">${article.updated ? `Обновлено ${escapeHtml(article.updated)}` : ''}</div></header>
      ${article.intro ? `<div class="article-intro">${inlineText(article.intro)}</div>` : ''}${blocks}${references}
    </article>${toc}</div>`;
  const route = parseRoute();
  if (route.anchor) {
    requestAnimationFrame(() => document.getElementById(decodeURIComponent(route.anchor))?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  } else {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }
}

function renderNotFound() {
  setTitle('Не найдено');
  app.innerHTML = `${breadcrumb([{ label: 'Главная', href: '/' }, { label: 'Не найдено' }])}${emptyState('Страница не найдена')}`;
}

async function renderRoute() {
  document.body.classList.remove('nav-open');
  const route = parseRoute();
  document.body.dataset.sec = sectionOfRoute(route);
  updateSidebar(route);
  try {
    if (route.type === 'home') renderHome();
    else if (route.type === 'section') renderSection(route.id);
    else if (route.type === 'franchise') renderFranchise(route.id);
    else if (route.type === 'category') renderCategory(route);
    else if (route.type === 'article') await renderArticle(route.id);
    else renderNotFound();
  } catch (error) {
    console.error(error);
    app.innerHTML = `${emptyState('Не удалось открыть материал')}`;
  }
  app.focus({ preventScroll: true });
}

function buildSearchItems() {
  state.searchItems = [];
  for (const section of state.navigation.sections) {
    state.searchItems.push({ title: section.title, description: section.description, href: `/section/${section.id}`, type: 'Раздел' });
    if (section.kind === 'franchises') {
      for (const franchise of section.items) {
        state.searchItems.push({ title: franchise.title, description: franchise.description, href: `/franchise/${franchise.id}`, type: 'Вселенная' });
        for (const category of franchise.categories) state.searchItems.push({ title: `${franchise.title} — ${category.title}`, description: category.description, href: `/category/${section.id}/${franchise.id}/${category.id}`, type: 'Категория' });
      }
    } else {
      for (const category of section.items) state.searchItems.push({ title: category.title, description: category.description, href: `/category/${section.id}/${category.id}`, type: 'Категория' });
    }
  }
  for (const article of state.articleIndex) state.searchItems.push({ title: article.title, description: article.description, href: `/article/${article.id}`, type: 'Статья' });
}

function showSearchResults(query) {
  const normalized = query.trim().toLocaleLowerCase('ru');
  if (!normalized) {
    searchResults.innerHTML = '';
    return;
  }
  const matches = state.searchItems.filter(item => `${item.title} ${item.description || ''}`.toLocaleLowerCase('ru').includes(normalized)).slice(0, 12);
  searchResults.innerHTML = matches.length ? matches.map(item => `<a class="search-result" href="#${escapeHtml(item.href)}"><strong>${escapeHtml(item.title)}</strong></a>`).join('') : '<p class="muted small">Ничего не найдено.</p>';
}

function openSearch() {
  searchLayer.hidden = false;
  searchInput.value = '';
  showSearchResults('');
  setTimeout(() => searchInput.focus(), 0);
}
function closeSearch() { searchLayer.hidden = true; }

function initTheme() {
  if (localStorage.getItem('archive-theme') === 'dark') document.documentElement.dataset.theme = 'dark';
  document.getElementById('theme-toggle').addEventListener('click', () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    if (next === 'dark') document.documentElement.dataset.theme = 'dark';
    else delete document.documentElement.dataset.theme;
    localStorage.setItem('archive-theme', next);
  });
}

function initInteractions() {
  document.querySelectorAll('[data-search-open]').forEach(btn => btn.addEventListener('click', () => { document.body.classList.remove('nav-open'); openSearch(); }));
  document.addEventListener('click', event => { if (event.target.matches('[data-close-nav]')) document.body.classList.remove('nav-open'); });
  document.getElementById('search-close').addEventListener('click', closeSearch);
  searchLayer.addEventListener('click', event => { if (event.target.matches('[data-close-search]')) closeSearch(); });
  searchInput.addEventListener('input', () => showSearchResults(searchInput.value));
  searchInput.addEventListener('keydown', event => {
    if (event.key === 'Enter') searchResults.querySelector('.search-result')?.click();
  });
  document.getElementById('mobile-menu-toggle').addEventListener('click', () => document.body.classList.toggle('nav-open'));
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape') { closeSearch(); closeLightbox(); document.body.classList.remove('nav-open'); }
  });
  app.addEventListener('click', event => {
    const image = event.target.closest('[data-lightbox]');
    if (image) openLightbox(image.dataset.lightbox, image.dataset.caption || image.alt || '');
  });
  document.getElementById('lightbox-close').addEventListener('click', closeLightbox);
  document.getElementById('lightbox').addEventListener('click', event => { if (event.target.id === 'lightbox') closeLightbox(); });
}

function openLightbox(src, caption) {
  const box = document.getElementById('lightbox');
  document.getElementById('lightbox-image').src = src;
  document.getElementById('lightbox-caption').textContent = caption;
  box.hidden = false;
}
function closeLightbox() {
  const box = document.getElementById('lightbox');
  if (box) box.hidden = true;
}

async function init() {
  try {
    const [navigationResponse, articlesResponse] = await Promise.all([
      fetch('./data/navigation.json'),
      fetch('./data/articles/index.json')
    ]);
    if (!navigationResponse.ok || !articlesResponse.ok) throw new Error('Не удалось загрузить файлы структуры архива.');
    state.navigation = await navigationResponse.json();
    state.articleIndex = await articlesResponse.json();
    buildSearchItems();
    renderSidebar();
    initTheme();
    initInteractions();
    window.addEventListener('hashchange', renderRoute);
    await renderRoute();
  } catch (error) {
    console.error(error);
    app.innerHTML = `${emptyState('Не удалось загрузить материалы')}`;
  }
}

init();
