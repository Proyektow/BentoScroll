import { getAllCaptures, deleteCapture, getAllStates, saveCapture, updateCardState, getAllFogPoints, addFogPoint } from './db.js';

const lockScreen = document.getElementById('vault-lock-screen');
const vaultContent = document.getElementById('vault-content');
const lockTitle = document.getElementById('lock-title');
const lockMsg = document.getElementById('lock-msg');
const pinDots = document.querySelectorAll('#pin-dots span');
const pinKeypad = document.getElementById('pin-keypad');
const pinConfigBtn = document.getElementById('btn-vault-pin');

const vaultGrid = document.getElementById('vault-grid');
const vaultSummary = document.getElementById('vault-summary');
const vTabs = document.querySelectorAll('.v-tab');

const modal = document.getElementById('capture-modal');
const modalImg = document.getElementById('modal-img');
const modalPalette = document.getElementById('modal-palette');
const modalMeta = document.getElementById('modal-meta');
const modalClose = document.getElementById('modal-close');
const modalDelete = document.getElementById('modal-delete');
const modalShare = document.getElementById('modal-share');

const PIN_KEY = 'bentoscroll_pin_hash';
let isUnlocked = false;
let pinMode = 'unlock'; // 'unlock' | 'setup'
let enteredPin = '';

let activeTab = 'captures';
let selectedCapture = null;
let cachedCards = [];

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

async function hashPin(pin) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(pin));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function lockVault() {
  if (localStorage.getItem(PIN_KEY)) {
    isUnlocked = false;
  }
}

export async function renderVault(allCards = []) {
  if (allCards.length) cachedCards = allCards;

  const savedHash = localStorage.getItem(PIN_KEY);
  pinConfigBtn.textContent = savedHash ? 'PIN ✓' : 'PIN';

  if (savedHash && !isUnlocked) {
    openPinScreen('unlock');
    return;
  }

  lockScreen.classList.add('hidden');
  vaultContent.classList.remove('hidden');

  const captures = await getAllCaptures();
  const states = await getAllStates();
  const savedIds = new Set(states.filter((s) => s.saved).map((s) => s.id));
  const savedSparks = cachedCards.filter((c) => savedIds.has(c.id));

  vaultSummary.textContent = `${captures.length} CAPTURAS · ${savedSparks.length} PÍLDORAS`;
  vaultGrid.innerHTML = '';

  const backupBar = document.createElement('div');
  backupBar.className = 'backup-bar';
  backupBar.innerHTML = `
    <button id="btn-export-backup" class="action-btn">↓ EXPORTAR BACKUP</button>
    <label class="action-btn" style="cursor:pointer">
      ↑ IMPORTAR BACKUP
      <input type="file" id="input-import-backup" accept=".json" style="display:none" />
    </label>
  `;
  vaultGrid.parentElement.querySelector('.backup-bar')?.remove();
  vaultGrid.before(backupBar);

  backupBar.querySelector('#btn-export-backup').addEventListener('click', exportBackup);
  backupBar.querySelector('#input-import-backup').addEventListener('change', importBackup);

  if (activeTab === 'captures') {
    vaultGrid.className = 'vault-grid captures-mode';
    if (captures.length === 0) {
      vaultGrid.innerHTML = `<p class="empty-msg">SIN CAPTURAS AÚN.<br>LAS FOTOS Y HUELLAS ACÚSTICAS NUNCA VAN A TU GALERÍA.</p>`;
      return;
    }

    captures.forEach((cap) => {
      const item = document.createElement('div');
      item.className = 'vault-photo-card';
      item.innerHTML = `
        <img src="${cap.image}" alt="Captura" loading="lazy" />
        <div class="mini-pal">
          ${cap.palette.map((c) => `<span style="background:${c}"></span>`).join('')}
        </div>
      `;
      item.addEventListener('click', () => openCaptureModal(cap));
      vaultGrid.appendChild(item);
    });
  } else {
    vaultGrid.className = 'vault-grid sparks-mode';
    if (savedSparks.length === 0) {
      vaultGrid.innerHTML = `<p class="empty-msg">NO TIENES PÍLDORAS GUARDADAS DESDE EL FEED.</p>`;
      return;
    }

    savedSparks.forEach((card) => {
      const item = document.createElement('div');
      item.className = 'vault-spark-card';
      const thumbHtml = card.image
        ? `<img class="vault-spark-thumb" src="${escapeHtml(card.image)}" alt="${escapeHtml(card.imageAlt || card.title)}" loading="lazy" />`
        : '';
      const deepNote = card.deep || card.highlight || '';

      item.innerHTML = `
        ${thumbHtml}
        <div class="vault-spark-info">
          <div class="vault-spark-head">
            <span class="tag">${escapeHtml(card.category)}</span>
            <button type="button" class="vault-unsave-btn">QUITAR</button>
          </div>
          <h3>${escapeHtml(card.title)}</h3>
          <p>${escapeHtml(card.text || card.highlight || card.deep || '')}</p>
          ${deepNote ? `<div class="vault-spark-deep">${escapeHtml(deepNote)}</div>` : ''}
        </div>
      `;

      const thumbEl = item.querySelector('.vault-spark-thumb');
      if (thumbEl) {
        thumbEl.addEventListener('click', (e) => {
          e.stopPropagation();
          window.dispatchEvent(new CustomEvent('bento:open-lightbox', { detail: card }));
        });
      }

      const unsaveBtn = item.querySelector('.vault-unsave-btn');
      unsaveBtn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const updated = await updateCardState(card.id, { saved: false });
        window.dispatchEvent(new CustomEvent('bento:state-changed', { detail: updated }));
        renderVault();
      });

      const deepBox = item.querySelector('.vault-spark-deep');
      if (deepBox) {
        item.style.cursor = 'pointer';
        item.addEventListener('click', () => deepBox.classList.toggle('open'));
      }

      vaultGrid.appendChild(item);
    });
  }
}

function openPinScreen(mode) {
  pinMode = mode;
  enteredPin = '';
  updateDots();
  lockTitle.textContent = mode === 'setup' ? 'CREAR PIN DE BÓVEDA' : 'BÓVEDA BLOQUEADA';
  lockMsg.textContent = mode === 'setup' ? 'Elige 4 dígitos para proteger tu archivo' : 'Introduce tu PIN de 4 dígitos';
  vaultContent.classList.add('hidden');
  lockScreen.classList.remove('hidden');
}

function updateDots() {
  pinDots.forEach((dot, i) => dot.classList.toggle('filled', i < enteredPin.length));
}

pinKeypad.addEventListener('click', async (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const k = btn.dataset.k;

  if (k === 'C') enteredPin = '';
  else if (k === '⌫') enteredPin = enteredPin.slice(0, -1);
  else if (enteredPin.length < 4) enteredPin += k;

  updateDots();

  if (enteredPin.length === 4) {
    const hashed = await hashPin(enteredPin);
    if (pinMode === 'setup') {
      localStorage.setItem(PIN_KEY, hashed);
      isUnlocked = true;
      renderVault();
    } else {
      if (hashed === localStorage.getItem(PIN_KEY)) {
        isUnlocked = true;
        renderVault();
      } else {
        lockMsg.textContent = 'PIN INCORRECTO';
        enteredPin = '';
        setTimeout(updateDots, 250);
      }
    }
  }
});

pinConfigBtn.addEventListener('click', () => {
  if (localStorage.getItem(PIN_KEY)) {
    if (confirm('¿Quieres desactivar el bloqueo por PIN de la Bóveda?')) {
      localStorage.removeItem(PIN_KEY);
      renderVault();
    }
  } else {
    openPinScreen('setup');
  }
});

async function exportBackup() {
  const payload = {
    version: 1,
    exportedAt: new Date().toISOString(),
    captures: await getAllCaptures(),
    states: await getAllStates(),
    fogPoints: await getAllFogPoints()
  };
  const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `bentoscroll-backup-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

async function importBackup(e) {
  const file = e.target.files[0];
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (Array.isArray(data.captures)) for (const cap of data.captures) await saveCapture(cap);
    if (Array.isArray(data.states)) for (const st of data.states) await updateCardState(st.id, st);
    if (Array.isArray(data.fogPoints)) for (const pt of data.fogPoints) await addFogPoint(pt);
    renderVault();
  } catch (err) {
    alert('Archivo de backup no válido.');
  }
}

function openCaptureModal(cap) {
  selectedCapture = cap;
  modalImg.src = cap.image;
  modalPalette.innerHTML = cap.palette
    .map((hex) => `<div class="swatch" style="background:${hex}"><span>${hex}</span></div>`)
    .join('');
  const dateStr = new Date(cap.createdAt).toLocaleString('es-ES', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
  modalMeta.textContent = `MODO: ${cap.filter.toUpperCase()} · ${dateStr} · SOLO LOCAL`;
  modal.classList.remove('hidden');
}

modalClose.addEventListener('click', () => modal.classList.add('hidden'));

modalDelete.addEventListener('click', async () => {
  if (!selectedCapture) return;
  await deleteCapture(selectedCapture.id);
  modal.classList.add('hidden');
  renderVault();
});

modalShare.addEventListener('click', async () => {
  if (!selectedCapture) return;
  try {
    const res = await fetch(selectedCapture.image);
    const blob = await res.blob();
    const file = new File([blob], `${selectedCapture.id}.webp`, { type: 'image/webp' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({
        files: [file],
        title: 'BentoScroll',
        text: `Paleta: ${selectedCapture.palette.join(', ')}`
      });
    } else {
      const a = document.createElement('a');
      a.href = selectedCapture.image;
      a.download = `${selectedCapture.id}.webp`;
      a.click();
    }
  } catch (e) {}
});

vTabs.forEach((tab) => {
  tab.addEventListener('click', () => {
    vTabs.forEach((t) => t.classList.remove('active'));
    tab.classList.add('active');
    activeTab = tab.dataset.vtab;
    renderVault();
  });
});
