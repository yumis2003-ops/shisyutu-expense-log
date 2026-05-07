/* ===================================================
   支出管理ログ — app.js
   =================================================== */

'use strict';

// ─── カテゴリー定義 ───────────────────────────────────────
const CATEGORIES = {
  '食費':   { emoji: '🍜', color: '#cc785c' },
  '交通費': { emoji: '🚃', color: '#5db8a6' },
  '住居費': { emoji: '🏠', color: '#8b7355' },
  '光熱費': { emoji: '💡', color: '#e8a55a' },
  '娯楽費': { emoji: '🎮', color: '#9b7eb8' },
  '医療費': { emoji: '🏥', color: '#5db872' },
  '衣類':   { emoji: '👕', color: '#e87ea5' },
  '教育費': { emoji: '📚', color: '#5b9bd5' },
  '通信費': { emoji: '📱', color: '#6c6a64' },
  '美容費': { emoji: '💄', color: '#d4517a' },
  '日用品': { emoji: '🧹', color: '#7da87b' },
  'その他': { emoji: '📦', color: '#a09d96' },
};

// ─── ストレージ ──────────────────────────────────────────
const STORAGE_KEY = 'shisyutu_log_v1';

function loadEntries() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) || [];
  } catch {
    return [];
  }
}

function saveEntries(entries) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
}

// ─── 状態 ────────────────────────────────────────────────
let entries = loadEntries();
let currentFilter = 'all';
let pendingDeleteId = null;

// ─── DOM 参照 ────────────────────────────────────────────
const inputDate        = document.getElementById('input-date');
const inputCategory    = document.getElementById('input-category');
const inputAmount      = document.getElementById('input-amount');
const inputDescription = document.getElementById('input-description');
const addBtn           = document.getElementById('add-btn');
const formError        = document.getElementById('form-error');

const totalAmountEl    = document.getElementById('total-amount');
const entryCountBadge  = document.getElementById('entry-count-badge');
const summaryBar       = document.getElementById('summary-bar');
const summaryLegend    = document.getElementById('summary-legend');

const categorySummary  = document.getElementById('category-summary');
const emptySummary     = document.getElementById('empty-summary');

const filterTabs       = document.getElementById('filter-tabs');
const logList          = document.getElementById('log-list');
const emptyLog         = document.getElementById('empty-log');

const exportBtn        = document.getElementById('export-btn');
const clearAllBtn      = document.getElementById('clear-all-btn');

const modalOverlay     = document.getElementById('modal-overlay');
const modalDesc        = document.getElementById('modal-desc');
const modalCancelBtn   = document.getElementById('modal-cancel-btn');
const modalConfirmBtn  = document.getElementById('modal-confirm-btn');

// ─── 初期化 ──────────────────────────────────────────────
function init() {
  // 今日の日付をデフォルトに
  inputDate.value = todayStr();
  render();
  buildFilterTabs();
}

function todayStr() {
  return new Date().toISOString().slice(0, 10);
}

function formatDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(dateStr + 'T00:00:00');
  return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日`;
}

function formatYen(n) {
  return '¥' + n.toLocaleString('ja-JP');
}

// ─── フォーム追加 ─────────────────────────────────────────
addBtn.addEventListener('click', () => {
  formError.textContent = '';
  const date        = inputDate.value;
  const category    = inputCategory.value;
  const amount      = parseInt(inputAmount.value, 10);
  const description = inputDescription.value.trim();

  if (!date)     { showError('日付を選択してください。'); inputDate.focus();     return; }
  if (!category) { showError('カテゴリーを選択してください。'); inputCategory.focus(); return; }
  if (!inputAmount.value || isNaN(amount) || amount <= 0) {
    showError('有効な金額を入力してください（1以上）。');
    inputAmount.focus();
    return;
  }

  const entry = {
    id: Date.now().toString(),
    date,
    category,
    amount,
    description: description || category,
  };

  entries.unshift(entry);
  saveEntries(entries);
  inputAmount.value      = '';
  inputDescription.value = '';
  inputDate.value        = todayStr();
  inputCategory.value    = '';

  render();
  buildFilterTabs();
});

function showError(msg) {
  formError.textContent = msg;
}

// ─── 削除モーダル ─────────────────────────────────────────
function requestDelete(id) {
  const entry = entries.find(e => e.id === id);
  if (!entry) return;
  pendingDeleteId = id;
  const cat = CATEGORIES[entry.category] || { emoji: '📦' };
  modalDesc.textContent =
    `${cat.emoji} ${entry.description}（${formatYen(entry.amount)}）を削除します。この操作は元に戻せません。`;
  modalOverlay.removeAttribute('hidden');
}

modalCancelBtn.addEventListener('click', closeModal);
modalOverlay.addEventListener('click', e => { if (e.target === modalOverlay) closeModal(); });

modalConfirmBtn.addEventListener('click', () => {
  if (!pendingDeleteId) return;
  entries = entries.filter(e => e.id !== pendingDeleteId);
  saveEntries(entries);
  pendingDeleteId = null;
  closeModal();
  render();
  buildFilterTabs();
});

function closeModal() {
  modalOverlay.setAttribute('hidden', '');
  pendingDeleteId = null;
}

// ─── リセット ─────────────────────────────────────────────
clearAllBtn.addEventListener('click', () => {
  if (!entries.length) return;
  if (confirm('すべての支出データを削除しますか？この操作は元に戻せません。')) {
    entries = [];
    currentFilter = 'all';
    saveEntries(entries);
    render();
    buildFilterTabs();
  }
});

// ─── エクスポート（CSV） ──────────────────────────────────
exportBtn.addEventListener('click', () => {
  if (!entries.length) { alert('エクスポートするデータがありません。'); return; }
  const header = '日付,カテゴリー,金額,メモ';
  const rows = entries.map(e =>
    `${e.date},${e.category},${e.amount},"${e.description.replace(/"/g, '""')}"`
  );
  const csv = '\uFEFF' + [header, ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href = url;
  a.download = `支出ログ_${todayStr()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
});

// ─── フィルタータブ構築 ───────────────────────────────────
function buildFilterTabs() {
  const usedCategories = [...new Set(entries.map(e => e.category))].sort();
  filterTabs.innerHTML = '';

  const allTab = makeTab('all', 'すべて');
  filterTabs.appendChild(allTab);

  usedCategories.forEach(cat => {
    const meta = CATEGORIES[cat] || { emoji: '📦' };
    filterTabs.appendChild(makeTab(cat, `${meta.emoji} ${cat}`));
  });

  // アクティブ状態を復元
  const target = filterTabs.querySelector(`[data-filter="${currentFilter}"]`);
  if (target) {
    target.classList.add('category-tab-active');
  } else {
    currentFilter = 'all';
    allTab.classList.add('category-tab-active');
  }
}

function makeTab(value, label) {
  const btn = document.createElement('button');
  btn.className = 'category-tab';
  btn.setAttribute('role', 'tab');
  btn.setAttribute('data-filter', value);
  btn.setAttribute('aria-selected', value === currentFilter ? 'true' : 'false');
  btn.textContent = label;
  btn.addEventListener('click', () => {
    currentFilter = value;
    document.querySelectorAll('.category-tab').forEach(t => {
      t.classList.remove('category-tab-active');
      t.setAttribute('aria-selected', 'false');
    });
    btn.classList.add('category-tab-active');
    btn.setAttribute('aria-selected', 'true');
    renderLog();
  });
  return btn;
}

// ─── 集計 ────────────────────────────────────────────────
function calcTotals() {
  const totals = {};
  let grand = 0;
  entries.forEach(e => {
    totals[e.category] = (totals[e.category] || 0) + e.amount;
    grand += e.amount;
  });
  return { totals, grand };
}

// ─── レンダリング（全体） ─────────────────────────────────
function render() {
  renderHeroStats();
  renderCategorySummary();
  renderLog();
}

// ─── ヒーロー統計 ─────────────────────────────────────────
function renderHeroStats() {
  const { totals, grand } = calcTotals();
  totalAmountEl.textContent = formatYen(grand);
  entryCountBadge.textContent = `${entries.length}件`;

  // 積み上げバー
  summaryBar.innerHTML = '';
  summaryLegend.innerHTML = '';

  if (grand === 0) return;

  Object.entries(totals)
    .sort((a, b) => b[1] - a[1])
    .forEach(([cat, amt]) => {
      const meta  = CATEGORIES[cat] || { emoji: '📦', color: '#a09d96' };
      const pct   = (amt / grand * 100).toFixed(2);

      const seg = document.createElement('div');
      seg.className = 'stat-bar-segment';
      seg.style.width = pct + '%';
      seg.style.background = meta.color;
      seg.title = `${cat}: ${formatYen(amt)} (${pct}%)`;
      summaryBar.appendChild(seg);

      const li = document.createElement('div');
      li.className = 'legend-item';
      li.innerHTML =
        `<span class="legend-dot" style="background:${meta.color}"></span>${meta.emoji} ${cat}`;
      summaryLegend.appendChild(li);
    });
}

// ─── カテゴリー集計カード ─────────────────────────────────
function renderCategorySummary() {
  const { totals, grand } = calcTotals();

  if (!Object.keys(totals).length) {
    categorySummary.innerHTML = '';
    categorySummary.style.display = 'none';
    emptySummary.classList.add('visible');
    return;
  }

  emptySummary.classList.remove('visible');
  categorySummary.style.display = '';

  const sorted = Object.entries(totals).sort((a, b) => b[1] - a[1]);
  categorySummary.innerHTML = '';

  sorted.forEach(([cat, amt]) => {
    const meta  = CATEGORIES[cat] || { emoji: '📦', color: '#a09d96' };
    const count = entries.filter(e => e.category === cat).length;
    const pct   = grand ? (amt / grand * 100).toFixed(1) : 0;

    const card = document.createElement('div');
    card.className = 'category-card';
    card.innerHTML = `
      <div class="category-card-accent" style="background:${meta.color}"></div>
      <div class="category-card-inner">
        <div class="category-card-emoji">${meta.emoji}</div>
        <div class="category-card-name">${cat}</div>
        <div class="category-card-amount">${formatYen(amt)}</div>
        <div class="category-card-count">${count}件 · 全体の ${pct}%</div>
        <div class="category-card-bar">
          <div class="category-card-bar-fill"
               style="width:${pct}%; background:${meta.color}"></div>
        </div>
      </div>`;
    categorySummary.appendChild(card);
  });
}

// ─── ログリスト ───────────────────────────────────────────
function renderLog() {
  const filtered = currentFilter === 'all'
    ? entries
    : entries.filter(e => e.category === currentFilter);

  // emptyLog 以外の子要素を削除
  logList.querySelectorAll('.log-item').forEach(el => el.remove());

  if (!filtered.length) {
    emptyLog.style.display = '';
    return;
  }
  emptyLog.style.display = 'none';

  filtered.forEach(entry => {
    const meta = CATEGORIES[entry.category] || { emoji: '📦', color: '#a09d96' };
    const item = document.createElement('div');
    item.className = 'log-item';
    item.dataset.id = entry.id;
    item.innerHTML = `
      <div class="log-item-dot" style="background:${meta.color}"></div>
      <div class="log-item-emoji">${meta.emoji}</div>
      <div class="log-item-info">
        <div class="log-item-desc">${escHtml(entry.description)}</div>
        <div class="log-item-meta">${formatDate(entry.date)} · ${escHtml(entry.category)}</div>
      </div>
      <div class="log-item-amount">${formatYen(entry.amount)}</div>
      <button class="log-item-delete" aria-label="${escHtml(entry.description)}を削除" data-id="${entry.id}">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
          <path d="M3 4h10M6 4V3a1 1 0 011-1h2a1 1 0 011 1v1M5 4l.5 8M11 4l-.5 8M7 7v4M9 7v4"
                stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </button>`;
    logList.appendChild(item);
  });

  // 削除ボタンにイベント付与
  logList.querySelectorAll('.log-item-delete').forEach(btn => {
    btn.addEventListener('click', () => requestDelete(btn.dataset.id));
  });
}

function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ─── キーボードショートカット ─────────────────────────────
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') closeModal();
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') addBtn.click();
});

// ─── 起動 ────────────────────────────────────────────────
init();
