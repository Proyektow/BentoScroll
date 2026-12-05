import { getAllStates, updateCardState, getDynamicCards, saveDynamicCards } from './db.js';
import { renderGame } from './games.js';
import { startScanner, stopScanner } from './scanner.js';
import { renderVault, lockVault } from './vault.js';
import { startLab, stopLab } from './lab.js';
import { renderFogMap } from './fog.js';

const viewFeedEl = document.getElementById('view-feed');
const feedEl = document.getElementById('feed');
const storiesRailEl = document.getElementById('stories-rail');
const progressTrackEl = document.getElementById('progress-track');
const statSeenEl = document.getElementById('stat-seen');
const layoutBtn = document.getElementById('btn-layout');
const shuffleBtn = document.getElementById('btn-shuffle');
const syncBtn = document.getElementById('btn-sync');
const syncLabel = document.getElementById('sync-label');
const themeBtn = document.getElementById('btn-theme');

const lightboxEl = document.getElementById('image-lightbox');
const lightboxImg = document.getElementById('lightbox-img');
const lightboxCat = document.getElementById('lightbox-cat');
const lightboxTitle = document.getElementById('lightbox-title');
const lightboxCaption = document.getElementById('lightbox-caption');
const lightboxCloseBtn = document.getElementById('lightbox-close');
const toastEl = document.getElementById('toast');

const navItems = document.querySelectorAll('.nav-item');
const views = document.querySelectorAll('.view');

let baseCards = [];
let allCards = [];
let currentList = [];
let statesMap = new Map();
let activeTopic = 'all';
let layoutMode = 'feed'; // 'feed' | 'grid'
let slideObserver = null;
let toastTimer = null;

const TOPICS = [
  { id: 'all', label: 'TODO', glyph: 'grid' },
  { id: 'espacio', label: 'ESPACIO', cover: './assets/cards/pale_blue_dot.webp', handle: '@bento.cosmos' },
  { id: 'naturaleza', label: 'NATURALEZA', cover: './assets/cards/bioluminescence.webp', handle: '@bento.abismo' },
  { id: 'arquitectura', label: 'ARQUITECTURA', cover: './assets/cards/kigumi_joinery.webp', handle: '@bento.formas' },
  { id: 'historia', label: 'HISTORIA', cover: './assets/cards/antikythera.webp', handle: '@bento.archivo' },
  { id: 'ciencia', label: 'CIENCIA', cover: './assets/cards/snowflake_macro.webp', handle: '@bento.fisica' },
  { id: 'arte', label: 'ARTE', cover: './assets/cards/kintsugi_bowl.webp', handle: '@bento.oficio' },
  { id: 'psicologia', label: 'PSICOLOGÍA', cover: './assets/cards/perception_clock.webp', handle: '@bento.mente' },
  { id: 'tecnologia', label: 'TECNOLOGÍA', cover: './assets/cards/euv_lithography.webp', handle: '@bento.silicio' },
  { id: 'retos', label: 'RETOS', glyph: 'bolt', handle: '@bento.retos' }
];

const TOPIC_MAP = new Map(TOPICS.map((t) => [t.id, t]));

const WIKI_CATEGORIES = [
  { key: 'Astronomía', topic: 'espacio', label: 'ESPACIO · WIKI', handle: '@wiki.cosmos' },
  { key: 'Biología_marina', topic: 'naturaleza', label: 'NATURALEZA · WIKI', handle: '@wiki.biologia' },
  { key: 'Arquitectura_antigua', topic: 'arquitectura', label: 'ARQUITECTURA · WIKI', handle: '@wiki.formas' },
  { key: 'Arqueología', topic: 'historia', label: 'HISTORIA · WIKI', handle: '@wiki.archivo' },
  { key: 'Fenómenos_ópticos', topic: 'ciencia', label: 'CIENCIA · WIKI', handle: '@wiki.fisica' },
  { key: 'Historia_del_arte', topic: 'arte', label: 'ARTE · WIKI', handle: '@wiki.arte' },
  { key: 'Psicología_cognitiva', topic: 'psicologia', label: 'PSICOLOGÍA · WIKI', handle: '@wiki.mente' },
  { key: 'Inteligencia_artificial', topic: 'tecnologia', label: 'TECNOLOGÍA · WIKI', handle: '@wiki.silicio' }
];

const ICON_HEART = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>`;
const ICON_DEEP = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/></svg>`;
const ICON_SHARE = `<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>`;
const ICON_BOOKMARK = `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>`;
const ICON_ZOOM = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
const ICON_GRID = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>`;
const ICON_STREAM = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="4" y="3" width="16" height="10"/><line x1="4" y1="17" x2="20" y2="17"/><line x1="4" y1="21" x2="14" y2="21"/></svg>`;

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function showToast(msg) {
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2100);
}

function openLightbox(card) {
  if (!lightboxEl || !card?.image) return;
  lightboxImg.src = card.image;
  lightboxImg.alt = card.imageAlt || card.title || '';
  lightboxCat.textContent = card.category || '';
  lightboxTitle.textContent = card.title || '';
  lightboxCaption.textContent = card.imageCaption || card.text || '';
  lightboxEl.classList.remove('hidden');
}

function closeLightbox() {
  if (!lightboxEl) return;
  lightboxEl.classList.add('hidden');
  lightboxImg.removeAttribute('src');
}

if (lightboxCloseBtn) {
  lightboxCloseBtn.addEventListener('click', closeLightbox);
}
if (lightboxEl) {
  lightboxEl.addEventListener('click', (e) => {
    if (e.target === lightboxEl) closeLightbox();
  });
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && lightboxEl && !lightboxEl.classList.contains('hidden')) {
    closeLightbox();
  }
});

window.addEventListener('bento:open-lightbox', (e) => {
  if (e.detail) openLightbox(e.detail);
});

window.addEventListener('bento:state-changed', (e) => {
  const st = e.detail;
  if (st?.id) {
    statesMap.set(st.id, st);
    updateHud();
    const cardEl = feedEl?.querySelector(`.ig-post[data-id="${CSS.escape(st.id)}"]`);
    if (cardEl) {
      const saveBtn = cardEl.querySelector('.btn-save');
      if (saveBtn) saveBtn.classList.toggle('saved', Boolean(st.saved));
    }
  }
});

/* --- MODO OSCURO E-INK --- */
if (themeBtn) {
  const savedTheme = localStorage.getItem('bentoscroll_theme');
  if (savedTheme === 'dark') {
    document.body.classList.add('dark-eink');
    themeBtn.textContent = '☀';
  }

  themeBtn.addEventListener('click', () => {
    const isDark = document.body.classList.toggle('dark-eink');
    localStorage.setItem('bentoscroll_theme', isDark ? 'dark' : 'light');
    themeBtn.textContent = isDark ? '☀' : '☾';
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', isDark ? '#111111' : '#f4f4f2');
  });
}

/* --- NAVEGACIÓN INFERIOR (5 PESTAÑAS) --- */
function switchToView(targetId) {
  navItems.forEach((n) => n.classList.toggle('active', n.dataset.target === targetId));
  views.forEach((v) => v.classList.toggle('active', v.id === targetId));

  if (targetId === 'view-scanner') startScanner();
  else stopScanner();

  if (targetId === 'view-lab') startLab();
  else stopLab();

  if (targetId === 'view-fog') renderFogMap();

  if (targetId === 'view-vault') {
    renderVault(allCards);
  } else {
    lockVault();
  }
}

navItems.forEach((btn) => {
  btn.addEventListener('click', () => switchToView(btn.dataset.target));
});

/* --- INICIALIZACIÓN --- */
async function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  try {
    const res = await fetch('./data/pack.json');
    baseCards = await res.json();
  } catch (err) {
    baseCards = [
      {
        id: 'fallback_1',
        type: 'spark',
        topic: 'tecnologia',
        category: 'SISTEMA · LOCAL',
        handle: '@bento.local',
        location: 'Modo sin conexión',
        readTime: 'LOCAL',
        title: 'BentoScroll activo en modo offline',
        text: 'No se pudo cargar pack.json, pero la aplicación local está operativa.',
        deep: 'Verifica que el archivo data/pack.json exista en el repositorio.'
      }
    ];
  }

  try {
    const states = await getAllStates();
    states.forEach((s) => statesMap.set(s.id, s));
  } catch (e) {}

  await rebuildAllCards();
  updateHud();
  renderStories();
  renderFeed();

  if (navigator.onLine) {
    const dyn = await getDynamicCards().catch(() => []);
    if (dyn.length < 3) syncOnlinePills(true);
  }
}

function normalizeCard(card) {
  if (card.topic && card.handle) return card;
  const fallbackTopic = card.type === 'game' ? 'retos' : 'tecnologia';
  const topicMeta = TOPIC_MAP.get(fallbackTopic);
  return {
    ...card,
    topic: card.topic || fallbackTopic,
    handle: card.handle || topicMeta?.handle || '@wiki.bento',
    location: card.location || (card.isOnline ? 'Wikipedia · Archivo vivo' : 'Bento Local'),
    readTime: card.readTime || (card.isOnline ? 'WIKI' : 'LOCAL')
  };
}

async function rebuildAllCards() {
  try {
    const dynCards = await getDynamicCards();
    allCards = [...baseCards, ...dynCards].map(normalizeCard);
  } catch (e) {
    allCards = [...baseCards].map(normalizeCard);
  }
}

async function syncOnlinePills(silent = false) {
  if (!navigator.onLine) {
    if (!silent) {
      if (syncLabel) {
        syncLabel.textContent = 'SIN RED';
        setTimeout(() => (syncLabel.textContent = 'RED +'), 1500);
      }
      showToast('Sin conexión: explorando archivo local');
    }
    return;
  }

  if (syncLabel) syncLabel.textContent = '...';

  try {
    const matchingCat = WIKI_CATEGORIES.find((c) => c.topic === activeTopic);
    const cat = matchingCat || WIKI_CATEGORIES[Math.floor(Math.random() * WIKI_CATEGORIES.length)];
    const url = `https://es.wikipedia.org/w/api.php?action=query&generator=categorymembers&gcmtitle=Categor%C3%ADa:${cat.key}&gcmlimit=30&gcmtype=page&prop=extracts|pageimages&piprop=thumbnail&pithumbsize=900&pilicense=any&exintro=1&explaintext=1&format=json&origin=*`;
    const res = await fetch(url);
    const data = await res.json();
    const pages = Object.values(data?.query?.pages || {});
    const existingIds = new Set(allCards.map((c) => c.id));

    const candidates = pages
      .filter((p) => p.extract && p.extract.length > 140 && !p.title.includes(':') && !existingIds.has('wiki_' + p.pageid));

    const illustrated = candidates.filter((p) => Boolean(p.thumbnail?.source)).sort(() => Math.random() - 0.5);
    const textOnly = candidates.filter((p) => !p.thumbnail?.source).sort(() => Math.random() - 0.5);
    const validPages = [...illustrated, ...textOnly].slice(0, 5);

    const newCards = validPages.map((p) => {
      const clean = p.extract.replace(/\s+/g, ' ').trim();
      const sentences = clean.split(/(?<=[.!?])\s+/);
      const shortText = sentences.slice(0, 2).join(' ').slice(0, 260);
      const deepText = sentences.slice(2, 5).join(' ').slice(0, 360);

      return {
        id: 'wiki_' + p.pageid,
        type: 'spark',
        isOnline: true,
        topic: cat.topic,
        category: cat.label,
        handle: cat.handle,
        location: 'Wikipedia · Lectura verificada',
        image: p.thumbnail?.source || null,
        imageAlt: p.title,
        imageCaption: p.thumbnail?.source ? `Wikimedia Commons · ${p.title}` : '',
        sourceUrl: `https://es.wikipedia.org/?curid=${p.pageid}`,
        readTime: 'WIKI',
        title: p.title,
        text: shortText,
        deep: deepText || 'Descargado automáticamente para consulta rápida incluso sin conexión.'
      };
    });

    if (newCards.length > 0) {
      await saveDynamicCards(newCards);
      await rebuildAllCards();
      renderStories();
      updateHud();

      if (!silent || (viewFeedEl && viewFeedEl.scrollTop < 40)) {
        renderFeed(false);
      }

      if (syncLabel) {
        syncLabel.textContent = silent ? 'RED +' : `+${newCards.length}`;
        if (!silent) setTimeout(() => (syncLabel.textContent = 'RED +'), 1600);
      }
      if (!silent) showToast(`+${newCards.length} píldoras ilustradas (${cat.label.split(' ')[0]})`);
    } else if (syncLabel) {
      syncLabel.textContent = 'RED +';
      if (!silent) showToast('Sin artículos nuevos en esta categoría; prueba otra vez');
    }
  } catch (err) {
    if (syncLabel) {
      syncLabel.textContent = 'ERROR';
      setTimeout(() => (syncLabel.textContent = 'RED +'), 1500);
    }
  }
}

function updateHud() {
  let seen = 0;
  let saved = 0;
  statesMap.forEach((s) => {
    if (s.seen) seen++;
    if (s.saved) saved++;
  });
  if (statSeenEl) {
    const netTag = navigator.onLine ? '' : ' · OFFLINE';
    statSeenEl.textContent = `${seen} VISTAS · ${saved} GUARDADAS${netTag}`;
  }
}

function renderProgressSegments(count, activeIdx = 0) {
  if (!progressTrackEl) return;
  progressTrackEl.innerHTML = '';
  const visibleCount = Math.min(Math.max(count, 1), 20);
  for (let i = 0; i < visibleCount; i++) {
    const seg = document.createElement('div');
    seg.className = 'prog-seg';
    const mappedIdx = count > 0 ? activeIdx % visibleCount : 0;
    if (i < mappedIdx) seg.classList.add('done');
    if (i === mappedIdx) seg.classList.add('current');
    progressTrackEl.appendChild(seg);
  }
}

function renderStories() {
  if (!storiesRailEl) return;
  storiesRailEl.innerHTML = '';

  TOPICS.forEach((topic) => {
    const count = topic.id === 'all'
      ? allCards.length
      : allCards.filter((c) => c.topic === topic.id).length;
    if (topic.id !== 'all' && count === 0) return;

    const btn = document.createElement('button');
    btn.className = `story-item ${activeTopic === topic.id ? 'active' : ''}`;
    btn.type = 'button';
    btn.dataset.topic = topic.id;
    btn.setAttribute('aria-pressed', activeTopic === topic.id ? 'true' : 'false');

    let mediaHtml = '';
    if (topic.cover) {
      mediaHtml = `<img class="story-thumb" src="${topic.cover}" alt="${escapeHtml(topic.label)}" loading="lazy" />`;
    } else if (topic.glyph === 'bolt') {
      mediaHtml = `<div class="story-glyph"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg></div>`;
    } else {
      mediaHtml = `<div class="story-glyph"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg></div>`;
    }

    btn.innerHTML = `
      <div class="story-ring">${mediaHtml}</div>
      <span class="story-label">${escapeHtml(topic.label)}</span>
    `;

    btn.addEventListener('click', () => {
      activeTopic = topic.id;
      renderStories();
      renderFeed(false);
      if (viewFeedEl) viewFeedEl.scrollTo({ top: 0, behavior: 'smooth' });
    });

    storiesRailEl.appendChild(btn);
  });
}

function getFilteredCards(shuffle = false) {
  let list = activeTopic === 'all'
    ? [...allCards]
    : allCards.filter((c) => c.topic === activeTopic);

  if (shuffle && list.length > 1) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [list[i], list[j]] = [list[j], list[i]];
    }
  }

  return list;
}

function updateLayoutButton() {
  if (!layoutBtn) return;
  const isGrid = layoutMode === 'grid';
  layoutBtn.classList.toggle('active', isGrid);
  layoutBtn.innerHTML = isGrid ? ICON_STREAM : ICON_GRID;
  layoutBtn.title = isGrid ? 'Volver al Feed editorial' : 'Vista cuadrícula Explorar';
}

function renderFeed(shuffle = false) {
  if (!feedEl) return;
  if (slideObserver) {
    slideObserver.disconnect();
    slideObserver = null;
  }

  feedEl.innerHTML = '';
  const list = getFilteredCards(shuffle);
  currentList = list;
  renderProgressSegments(list.length, 0);

  feedEl.classList.toggle('explore-mode', layoutMode === 'grid');
  updateLayoutButton();

  if (layoutMode === 'grid') {
    list.forEach((card) => {
      const tile = document.createElement('button');
      tile.type = 'button';
      tile.className = `explore-tile ${card.type === 'game' ? 'game-tile' : card.image ? '' : 'text-tile'}`;
      tile.dataset.id = card.id;

      if (card.image) {
        tile.innerHTML = `
          <img src="${escapeHtml(card.image)}" alt="${escapeHtml(card.imageAlt || card.title)}" loading="lazy" />
          <div class="explore-tile-overlay">
            <span class="explore-tile-tag">${escapeHtml(card.topic || 'BENTO')}</span>
            <span class="explore-tile-title">${escapeHtml(card.title)}</span>
          </div>
        `;
      } else {
        tile.innerHTML = `
          <span class="explore-tile-tag">${escapeHtml(card.category)}</span>
          <span class="explore-tile-title">${escapeHtml(card.title)}</span>
        `;
      }

      tile.addEventListener('click', () => {
        layoutMode = 'feed';
        renderFeed(false);
        const targetPost = feedEl.querySelector(`.ig-post[data-id="${CSS.escape(card.id)}"]`);
        if (targetPost) {
          requestAnimationFrame(() => {
            const hudEl = viewFeedEl?.querySelector('.hud');
            const hudH = hudEl ? hudEl.offsetHeight : 66;
            const targetTop = Math.max(0, targetPost.offsetTop - hudH - 8);
            viewFeedEl?.scrollTo({ top: targetTop, behavior: 'auto' });
            targetPost.classList.add('highlight-flash');
            setTimeout(() => targetPost.classList.remove('highlight-flash'), 1200);
          });
        }
      });

      feedEl.appendChild(tile);
    });

    appendMindfulFooter(list.length);
    return;
  }

  list.forEach((card, index) => {
    const st = statesMap.get(card.id) || { seen: false, saved: false, liked: false };
    const isGame = card.type === 'game';
    const topicMeta = TOPIC_MAP.get(card.topic);

    const post = document.createElement('article');
    post.className = `ig-post ${isGame ? 'is-game' : ''}`;
    post.dataset.id = card.id;
    post.dataset.index = index;

    const avatarHtml = topicMeta?.cover
      ? `<img src="${topicMeta.cover}" alt="" />`
      : isGame
      ? '⚡'
      : '●';

    const pillClass = isGame ? 'is-reto' : card.isOnline ? 'is-wiki' : '';
    const pillText = isGame ? 'RETO' : card.readTime || (card.isOnline ? 'WIKI' : 'LOCAL');

    const mediaBlockHtml = card.image
      ? `
        <div class="post-media">
          <img src="${escapeHtml(card.image)}" alt="${escapeHtml(card.imageAlt || card.title)}" loading="${index < 2 ? 'eager' : 'lazy'}" />
          <button type="button" class="media-zoom-btn" aria-label="Ampliar imagen">${ICON_ZOOM}</button>
          ${card.imageCaption ? `<div class="media-caption-bar">${escapeHtml(card.imageCaption)}</div>` : ''}
          <div class="heart-burst" aria-hidden="true">${ICON_HEART}</div>
        </div>
      `
      : !isGame
      ? `
        <div class="post-media">
          <div class="poster-fallback">
            <span class="poster-kicker">${escapeHtml(card.category)}</span>
            <p class="poster-headline">${escapeHtml(card.title)}</p>
            <span class="poster-footer">${escapeHtml(card.location || 'Archivo local')}</span>
          </div>
          <div class="heart-burst" aria-hidden="true">${ICON_HEART}</div>
        </div>
      `
      : '';

    const hasDeepContent = Boolean(card.deep || card.question || card.sourceUrl);

    post.innerHTML = `
      <header class="post-header">
        <div class="post-author">
          <div class="topic-avatar">${avatarHtml}</div>
          <div class="author-meta">
            <span class="post-handle">${escapeHtml(card.handle || '@bento.local')}</span>
            <span class="post-location">${escapeHtml(card.location || card.category)}</span>
          </div>
        </div>
        <span class="time-pill ${pillClass}">${escapeHtml(pillText)}</span>
      </header>

      ${mediaBlockHtml}

      <div class="post-actions">
        <div class="actions-left">
          <button type="button" class="icon-action-btn btn-like ${st.liked ? 'liked' : ''}" aria-label="Me inspira" aria-pressed="${st.liked ? 'true' : 'false'}">
            ${ICON_HEART}
          </button>
          ${hasDeepContent ? `
            <button type="button" class="icon-action-btn btn-deep" aria-expanded="false">
              ${ICON_DEEP}
              <span>PROFUNDIZAR</span>
            </button>
          ` : ''}
          <button type="button" class="icon-action-btn btn-share" aria-label="Compartir píldora">
            ${ICON_SHARE}
          </button>
        </div>
        <button type="button" class="icon-action-btn btn-save ${st.saved ? 'saved' : ''}" aria-label="Guardar en bóveda" aria-pressed="${st.saved ? 'true' : 'false'}">
          ${ICON_BOOKMARK}
        </button>
      </div>

      <div class="post-body">
        <div class="post-tag-row">
          <span class="tag">${escapeHtml(card.category)}</span>
        </div>
        <h2 class="bento-title">${escapeHtml(card.title)}</h2>
        ${card.text ? `<p class="bento-text">${escapeHtml(card.text)}</p>` : ''}
        ${card.highlight ? `<div class="bento-highlight">${escapeHtml(card.highlight)}</div>` : ''}
        <div class="dynamic-slot"></div>
        ${hasDeepContent ? `
          <div class="bento-deep">
            <span class="deep-kicker">DOSSIER · DETRÁS DE LA IMAGEN</span>
            ${card.deep ? `<p>${escapeHtml(card.deep)}</p>` : ''}
            ${card.question ? `<p class="deep-question">Para pensar: ${escapeHtml(card.question)}</p>` : ''}
            ${card.sourceUrl ? `<a class="wiki-ext-link" href="${escapeHtml(card.sourceUrl)}" target="_blank" rel="noopener noreferrer">Leer artículo completo en Wikipedia ↗</a>` : ''}
          </div>
        ` : ''}
      </div>
    `;

    const slot = post.querySelector('.dynamic-slot');

    if (card.type === 'trivia') {
      const grid = document.createElement('div');
      grid.className = 'options-grid';
      card.options.forEach((opt, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'opt-btn';
        btn.textContent = opt;
        btn.addEventListener('click', () => {
          grid.querySelectorAll('.opt-btn').forEach((b) => (b.disabled = true));
          btn.classList.add(idx === card.answer ? 'correct' : 'wrong');
          if (idx !== card.answer) grid.children[card.answer].classList.add('correct');
          const deepBox = post.querySelector('.bento-deep');
          const deepBtn = post.querySelector('.btn-deep');
          if (deepBox) deepBox.classList.add('open');
          if (deepBtn) {
            deepBtn.classList.add('deep-open');
            deepBtn.setAttribute('aria-expanded', 'true');
            const label = deepBtn.querySelector('span');
            if (label) label.textContent = 'OCULTAR';
          }
        });
        grid.appendChild(btn);
      });
      slot.appendChild(grid);
    } else if (isGame) {
      renderGame(slot, card.gameType);
    }

    const likeBtn = post.querySelector('.btn-like');
    const setLiked = async (forceTrue = false) => {
      const cur = Boolean(statesMap.get(card.id)?.liked);
      const nextLiked = forceTrue ? true : !cur;
      if (nextLiked !== cur) {
        const updated = await updateCardState(card.id, { liked: nextLiked });
        statesMap.set(card.id, updated);
      }
      likeBtn.classList.toggle('liked', nextLiked);
      likeBtn.setAttribute('aria-pressed', nextLiked ? 'true' : 'false');
    };

    likeBtn.addEventListener('click', () => setLiked(false));

    const mediaEl = post.querySelector('.post-media');
    if (mediaEl) {
      const imgEl = mediaEl.querySelector('img');
      if (imgEl) {
        imgEl.addEventListener('error', () => {
          imgEl.style.display = 'none';
          if (!mediaEl.querySelector('.poster-fallback')) {
            const fb = document.createElement('div');
            fb.className = 'poster-fallback';
            fb.innerHTML = `
              <span class="poster-kicker">${escapeHtml(card.category)}</span>
              <p class="poster-headline">${escapeHtml(card.title)}</p>
              <span class="poster-footer">${escapeHtml(card.location || 'Archivo local')}</span>
            `;
            mediaEl.prepend(fb);
          }
        });
      }

      const zoomBtn = mediaEl.querySelector('.media-zoom-btn');
      if (zoomBtn) {
        zoomBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          openLightbox(card);
        });
      }

      const heartBurst = mediaEl.querySelector('.heart-burst');
      let lastTap = 0;
      mediaEl.addEventListener('click', (e) => {
        if (e.target.closest('.media-zoom-btn')) return;
        const now = Date.now();
        if (now - lastTap < 320) {
          lastTap = 0;
          setLiked(true);
          if (heartBurst) {
            heartBurst.classList.remove('pop');
            void heartBurst.offsetWidth;
            heartBurst.classList.add('pop');
          }
        } else {
          lastTap = now;
        }
      });
    }

    const deepBtn = post.querySelector('.btn-deep');
    if (deepBtn) {
      deepBtn.addEventListener('click', () => {
        const box = post.querySelector('.bento-deep');
        const isOpen = box.classList.toggle('open');
        deepBtn.classList.toggle('deep-open', isOpen);
        deepBtn.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
        const span = deepBtn.querySelector('span');
        if (span) span.textContent = isOpen ? 'OCULTAR' : 'PROFUNDIZAR';
      });
    }

    const shareBtn = post.querySelector('.btn-share');
    if (shareBtn) {
      shareBtn.addEventListener('click', async () => {
        const shareText = `${card.title}\n\n${card.highlight || card.text || ''}${card.sourceUrl ? '\n' + card.sourceUrl : ''}`.trim();
        try {
          if (navigator.share) {
            await navigator.share({ title: `BentoScroll · ${card.category}`, text: shareText });
            return;
          }
        } catch (err) {
          if (err?.name === 'AbortError') return;
        }
        try {
          await navigator.clipboard.writeText(shareText);
          showToast('Idea copiada al portapapeles');
        } catch {
          showToast('Listo para compartir manualmente');
        }
      });
    }

    const saveBtn = post.querySelector('.btn-save');
    saveBtn.addEventListener('click', async () => {
      const current = Boolean(statesMap.get(card.id)?.saved);
      const updated = await updateCardState(card.id, { saved: !current });
      statesMap.set(card.id, updated);
      saveBtn.classList.toggle('saved', updated.saved);
      saveBtn.setAttribute('aria-pressed', updated.saved ? 'true' : 'false');
      updateHud();
      showToast(updated.saved ? 'Guardada en Bóveda' : 'Retirada de Bóveda');
    });

    feedEl.appendChild(post);
  });

  appendMindfulFooter(list.length);
  observeSlides();
}

function appendMindfulFooter(count) {
  const endCard = document.createElement('section');
  endCard.className = 'mindful-end-card';
  const topicLabel = TOPIC_MAP.get(activeTopic)?.label || 'TODO';
  endCard.innerHTML = `
    <span class="tag">FIN DEL RECORRIDO · ${escapeHtml(topicLabel)}</span>
    <h3>${count} ${count === 1 ? 'píldora explorada' : 'píldoras en esta selección'}</h3>
    <p>Sin scroll infinito ni algoritmos que secuestren tu atención. Puedes descubrir más artículos ilustrados, volver a ver todos los temas o crear tus propias capturas.</p>
    <div class="bento-footer">
      <button type="button" class="action-btn red-btn" id="btn-end-sync">TRAER MÁS DE WIKI</button>
      ${activeTopic !== 'all'
        ? '<button type="button" class="action-btn" id="btn-end-all">VER TODOS LOS TEMAS</button>'
        : '<button type="button" class="action-btn" id="btn-end-scanner">IR A ÓPTICA</button>'
      }
    </div>
  `;

  endCard.querySelector('#btn-end-sync')?.addEventListener('click', () => syncOnlinePills(false));
  endCard.querySelector('#btn-end-all')?.addEventListener('click', () => {
    activeTopic = 'all';
    renderStories();
    renderFeed(false);
    viewFeedEl?.scrollTo({ top: 0, behavior: 'smooth' });
  });
  endCard.querySelector('#btn-end-scanner')?.addEventListener('click', () => switchToView('view-scanner'));

  feedEl.appendChild(endCard);
}

function observeSlides() {
  slideObserver = new IntersectionObserver(
    (entries) => {
      entries.forEach(async (entry) => {
        if (entry.isIntersecting) {
          const id = entry.target.dataset.id;
          const idx = Number(entry.target.dataset.index);
          renderProgressSegments(currentList.length, idx);

          if (!statesMap.get(id)?.seen) {
            const updated = await updateCardState(id, { seen: true });
            statesMap.set(id, updated);
            updateHud();
          }
        }
      });
    },
    { threshold: 0.45 }
  );

  feedEl.querySelectorAll('.ig-post').forEach((s) => slideObserver.observe(s));
}

if (layoutBtn) {
  layoutBtn.addEventListener('click', () => {
    layoutMode = layoutMode === 'feed' ? 'grid' : 'feed';
    renderFeed(false);
    viewFeedEl?.scrollTo({ top: 0, behavior: 'smooth' });
  });
}

if (shuffleBtn) {
  shuffleBtn.addEventListener('click', () => {
    viewFeedEl?.scrollTo({ top: 0, behavior: 'smooth' });
    renderFeed(true);
    showToast('Feed mezclado');
  });
}

if (syncBtn) {
  syncBtn.addEventListener('click', () => syncOnlinePills(false));
}

init();
