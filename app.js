const c = document.getElementById('c'), ctx = c.getContext('2d');

// ★ ここでライブハウス別のフォーマットを登録・追加できます
const venues = [
  { id: 'venue1', name: 'NAVARO', files: ['page1.png'] },
  { id: 'venue2', name: 'Django', files: ['Django_p1.png', 'Django_p2.png'] },
  { id: 'venue3', name: 'B.9', files: ['venue3_p1.png', 'venue3_p2.png'] }
];

let currentVenueId = '', viewZoom = 1.0;
let pages = [{ items: [], paths: [] }, { items: [], paths: [] }], pg = 0, bgImgs = [null, null];
let selIdx = -1, penMode = false, dragging = false, curPath = null, offX = 0, offY = 0;

// プルダウン初期化（先頭に「ライブハウス選択」を追加）
const venueSelect = document.getElementById('venueSelect');
const defaultOpt = document.createElement('option');
defaultOpt.value = '';
defaultOpt.textContent = 'ライブハウス選択';
defaultOpt.disabled = true;
defaultOpt.selected = true;
venueSelect.appendChild(defaultOpt);

venues.forEach(v => {
  const opt = document.createElement('option');
  opt.value = v.id; opt.textContent = v.name;
  venueSelect.appendChild(opt);
});

function loadVenueImages(venueId) {
  currentVenueId = venueId;
  venueSelect.value = venueId;
  bgImgs = [null, null];
  const v = venues.find(item => item.id === venueId);
  if (v && v.files && v.files.length > 0) {
    v.files.forEach((src, i) => {
      const img = new Image();
      img.onload = () => { bgImgs[i] = img; if (i === pg) applyBgSize(true); };
      img.onerror = () => { if (i === pg) applyBgSize(true); };
      img.src = src + '?v=42';
    });
  } else {
    applyBgSize(true);
  }
}

function changeVenue(venueId) { selIdx = -1; loadVenueImages(venueId); }


function applyBgSize(autoFit = false) {
  const img = bgImgs[pg];
  c.width = 794;
  c.height = img ? Math.round(img.height * (794 / img.width)) : 1123;
  if (autoFit) fitScreen();
  else applyViewZoom();
  draw();
}

// スマホ画面幅に全体をぴったり合わせる
function fitScreen() {
  const areaW = document.getElementById('mainArea').clientWidth - 24;
  viewZoom = Math.min(1.0, Math.max(0.3, areaW / c.width));
  applyViewZoom();
}

function chgZoom(delta) {
  viewZoom = Math.min(2.0, Math.max(0.3, viewZoom + delta));
  applyViewZoom();
}

// 内部解像度(794px)は保ったまま、見た目の表示サイズだけ伸縮させる
function applyViewZoom() {
  c.style.width = Math.round(c.width * viewZoom) + 'px';
  c.style.height = Math.round(c.height * viewZoom) + 'px';
}

function draw() {
  const cur = pages[pg];
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, c.width, c.height);
  if (bgImgs[pg]) ctx.drawImage(bgImgs[pg], 0, 0, c.width, c.height);
  ctx.lineWidth = 3; ctx.strokeStyle = '#ef4444'; ctx.lineCap = 'round';
  cur.paths.forEach(p => { if (p.length < 2) return; ctx.beginPath(); ctx.moveTo(p.x, p.y); p.forEach(pt => ctx.lineTo(pt.x, pt.y)); ctx.stroke(); });

  cur.items.forEach((it, i) => {
    ctx.save();
    ctx.translate(it.x, it.y);
    if (it.angle) ctx.rotate((it.angle * Math.PI) / 180);

    if (it.type === 'mic') {
      const s = it.size || 20, r = s * 0.45;
      ctx.strokeStyle = '#000'; ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, s * 0.9); ctx.lineTo(0, -s * 0.9); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.65, -s * 0.55); ctx.lineTo(0, -s * 0.95); ctx.lineTo(r * 0.65, -s * 0.55); ctx.stroke();
      if (i === selIdx) { ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2; ctx.strokeRect(-22, -22, 44, 44); }
    } else if (it.type === 'stamp') {
      ctx.font = `bold ${it.size || 16}px sans-serif`;
      ctx.fillStyle = it.color; ctx.fillRect(-28, -16, 56, 32);
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(it.text, 0, 0);
      if (i === selIdx) { ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 2; ctx.strokeRect(-32, -20, 64, 40); }
    } else {
      const sz = it.size || 18;
      ctx.font = `bold ${sz}px sans-serif`;
      ctx.textAlign = 'left'; ctx.textBaseline = 'top';
      ctx.fillStyle = it.color || '#000';
      const lines = it.text.split('\n');
      let maxW = 20;
      lines.forEach((ln, li) => {
        const w = ctx.measureText(ln).width;
        if (w > maxW) maxW = w;
        ctx.fillText(ln, 0, li * (sz + 4));
      });
      if (i === selIdx) { ctx.strokeStyle = '#3b82f6'; ctx.lineWidth = 1.5; ctx.strokeRect(-4, -4, maxW + 8, lines.length * (sz + 4) + 6); }
    }
    ctx.restore();
  });
}

function chgPage(idx) { pg = idx; selIdx = -1; applyBgSize(true); }

function getPos(e) {
  const r = c.getBoundingClientRect(), t = e.touches ? e.touches.item(0) : e;
  return { x: (t.clientX - r.left) * (c.width / r.width), y: (t.clientY - r.top) * (c.height / r.height) };
}

// タッチ・マウス操作（パーツを掴んだ時だけスクロールを止める）
c.addEventListener('touchstart', e => {
  const p = getPos(e), cur = pages[pg];
  if (penMode) { e.preventDefault(); dragging = true; curPath = [p]; cur.paths.push(curPath); draw(); return; }
  selIdx = -1;
  for (let i = cur.items.length - 1; i >= 0; i--) {
    const it = cur.items[i];
    const hitW = it.type === 'text' ? 150 : 55, hitH = it.type === 'text' ? 55 : 40;
    if (p.x >= it.x - 40 && p.x <= it.x + hitW && p.y >= it.y - 30 && p.y <= it.y + hitH) {
      e.preventDefault();
      selIdx = i; dragging = true; offX = p.x - it.x; offY = p.y - it.y; break;
    }
  }
  draw();
}, { passive: false });

c.addEventListener('touchmove', e => {
  if (!dragging) return;
  e.preventDefault();
  const p = getPos(e);
  if (penMode && curPath) { curPath.push(p); draw(); }
  else if (selIdx >= 0) { pages[pg].items[selIdx].x = p.x - offX; pages[pg].items[selIdx].y = p.y - offY; draw(); }
}, { passive: false });

c.addEventListener('mousedown', e => {
  const p = getPos(e), cur = pages[pg];
  if (penMode) { dragging = true; curPath = [p]; cur.paths.push(curPath); draw(); return; }
  selIdx = -1;
  for (let i = cur.items.length - 1; i >= 0; i--) {
    const it = cur.items[i];
    const hitW = it.type === 'text' ? 150 : 55, hitH = it.type === 'text' ? 55 : 40;
    if (p.x >= it.x - 40 && p.x <= it.x + hitW && p.y >= it.y - 30 && p.y <= it.y + hitH) {
      selIdx = i; dragging = true; offX = p.x - it.x; offY = p.y - it.y; break;
    }
  }
  draw();
});

window.addEventListener('mousemove', e => {
  if (!dragging) return; const p = getPos(e);
  if (penMode && curPath) { curPath.push(p); draw(); }
  else if (selIdx >= 0) { pages[pg].items[selIdx].x = p.x - offX; pages[pg].items[selIdx].y = p.y - offY; draw(); }
});
window.addEventListener('mouseup', () => { dragging = false; curPath = null; });
window.addEventListener('touchend', () => { dragging = false; curPath = null; });

let isEditingText = false;

function addText() {
  isEditingText = false;
  const ta = document.getElementById('modalTextArea');
  ta.value = '';
  document.getElementById('textModal').style.display = 'flex';
  setTimeout(() => ta.focus(), 50);
}

function editSelText() {
  if (selIdx >= 0 && pages[pg].items[selIdx].type === 'text') {
    isEditingText = true;
    const ta = document.getElementById('modalTextArea');
    ta.value = pages[pg].items[selIdx].text;
    document.getElementById('textModal').style.display = 'flex';
    setTimeout(() => ta.focus(), 50);
  }
}

function closeTextModal() {
  document.getElementById('textModal').style.display = 'none';
}

function submitTextModal() {
  const val = document.getElementById('modalTextArea').value;
  if (val.trim() !== '') {
    if (isEditingText && selIdx >= 0) {
      pages[pg].items[selIdx].text = val;
    } else {
      pages[pg].items.push({ type: 'text', text: val, x: 200, y: 200, size: 16, angle: 0, color: '#000' });
      selIdx = pages[pg].items.length - 1;
    }
    draw();
  }
  closeTextModal();
}

function setSelColor(col) { if (selIdx >= 0 && pages[pg].items[selIdx].type === 'text') { pages[pg].items[selIdx].color = col; draw(); } }
function addMic() { pages[pg].items.push({ type: 'mic', x: 350, y: 300, size: 22, angle: 0 }); selIdx = pages[pg].items.length - 1; draw(); }
function addStamp(text, color) { pages[pg].items.push({ type: 'stamp', text, color, x: 350, y: 300, size: 16, angle: 0 }); selIdx = pages[pg].items.length - 1; draw(); }
function togglePen() { penMode = !penMode; document.getElementById('penBtn').classList.toggle('active', penMode); }
function moveSel(dx, dy) { if (selIdx >= 0) { pages[pg].items[selIdx].x += dx; pages[pg].items[selIdx].y += dy; draw(); } }
function rotateSel(deg) { if (selIdx >= 0) { pages[pg].items[selIdx].angle = ((pages[pg].items[selIdx].angle || 0) + deg) % 360; draw(); } }
function resizeSel(d) { if (selIdx >= 0) { pages[pg].items[selIdx].size = Math.max(10, (pages[pg].items[selIdx].size || 16) + d); draw(); } }
function delSelected() { const cur = pages[pg]; if (selIdx >= 0) { cur.items.splice(selIdx, 1); selIdx = -1; draw(); } else if (cur.paths.length) { cur.paths.pop(); draw(); } }
function resetAll() { if (confirm('書き込みをすべて消去しますか？')) { pages[pg] = { items: [], paths: [] }; selIdx = -1; draw(); } }

function saveJSON() {
  const jsonStr = JSON.stringify({ version: 2, venueId: currentVenueId, pages: pages });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([jsonStr], { type: 'application/json' }));
  a.download = `PA_${currentVenueId}_${new Date().toISOString().slice(0,10)}.json`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

function loadJSONFile(input) {
  const f = input.files && input.files.item(0);
  if (!f) return;
  const r = new FileReader();
  r.onload = function(ev) {
    try {
      const d = JSON.parse(ev.target.result);
      if (d && Array.isArray(d.pages)) {
        pages = d.pages; selIdx = -1;
        loadVenueImages(d.venueId || venues.id);
        alert('データを復元しました！（' + f.name + '）');
      } else { alert('データ形式が正しくありません。'); }
    } catch (err) { alert('JSON解析エラー：' + err.message); }
    input.value = '';
  };
  r.readAsText(f, 'UTF-8');
}

function savePNG() {
  selIdx = -1; draw();
  const a = document.createElement('a');
  a.href = c.toDataURL('image/png');
  a.download = `PA_${currentVenueId}_p${pg + 1}.png`;
  document.body.appendChild(a); a.click(); document.body.removeChild(a);
}

loadVenueImages(currentVenueId);
applyBgSize(true);

// ★ 初心者向けの作成例（サンプルデータ）読み込み機能
function loadSampleData() {
  if (!confirm('現在の入力内容を消去して、標準バンドの作成例（見本）を読み込みますか？')) return;

  pages = [
    // 1ページ目：セッティング図の見本
    {
      items: [
        { type: 'text', text: '【見本】バンド名：THE SAMPLE\n※文字やアイコンを動かして編集できます', x: 40, y: 30, size: 15, angle: 0, color: '#2563eb' },
        { type: 'stamp', text: 'Dr', color: '#f59e0b', x: 397, y: 260, size: 16, angle: 0 },
        { type: 'mic', x: 397, y: 310, size: 20, angle: 0 },
        { type: 'stamp', text: 'Amp', color: '#4b5563', x: 180, y: 280, size: 16, angle: 0 },
        { type: 'mic', x: 180, y: 325, size: 20, angle: 0 },
        { type: 'stamp', text: 'Gt1', color: '#3b82f6', x: 180, y: 460, size: 16, angle: 0 },
        { type: 'mic', x: 180, y: 415, size: 20, angle: 180 },
        { type: 'stamp', text: 'Vo', color: '#ef4444', x: 397, y: 480, size: 16, angle: 0 },
        { type: 'mic', x: 397, y: 435, size: 22, angle: 180 },
        { type: 'stamp', text: 'Mon', color: '#64748b', x: 397, y: 540, size: 16, angle: 0 },
        { type: 'stamp', text: 'Gt2', color: '#06b6d4', x: 610, y: 460, size: 16, angle: 0 },
        { type: 'stamp', text: 'Amp', color: '#4b5563', x: 610, y: 280, size: 16, angle: 0 },
        { type: 'mic', x: 610, y: 325, size: 20, angle: 0 },
        { type: 'stamp', text: 'Ba', color: '#8b5cf6', x: 510, y: 360, size: 16, angle: 0 },
        { type: 'stamp', text: 'DI', color: '#0f766e', x: 510, y: 280, size: 16, angle: 0 }
      ],
      paths: []
    },
    // 2ページ目：PA表（チャンネルリスト）の見本
    {
      items: [
        { type: 'text', text: '【PA表 記入例】', x: 60, y: 50, size: 18, angle: 0, color: '#2563eb' },
        { type: 'text', text: '1ch：Kick（会場マイク希望）\n2ch：Snare（会場マイク希望）\n3ch：Top（会場マイク希望）\n4ch：Bass（DI希望 / ライン出力）\n5ch：Gt1（アンプにマイク立て希望）\n6ch：Gt2（アンプにマイク立て希望）\n7ch：Vo（SM58 / 持込なし）\n8ch：Cho（Gt1マイク）', x: 80, y: 140, size: 16, angle: 0, color: '#000000' },
        { type: 'text', text: '【モニター（返し）要望】\n・Vo：自分の声とGt1を大きめに\n・Dr：クリック音なし、BassとVo重視\n・全体：MC時はVoのリバーブOFF希望', x: 80, y: 420, size: 15, angle: 0, color: '#dc2626' }
      ],
      paths: []
    }
  ];

  selIdx = -1;
  draw();
  alert('作成例を読み込みました！「1: セッティング図」と「2: PA表」を切り替えて確認・編集できます。');
}
