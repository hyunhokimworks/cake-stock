'use strict';
/* 케이크 재고 — 매장 케이크 재고·발주·예약 관리
 * 모든 변경은 '이벤트'로 쌓고(누가·언제·무엇), 재고는 이벤트를 다시 계산해서 낸다.
 * 그래서 여러 폰이 동시에 써도 충돌이 없고, 기록 탭에서 아무 작업이나 되돌릴 수 있다.
 * 공유: Supabase 연결 시 사장님·직원 폰이 같은 데이터를 본다(설정 탭). 미연결이면 이 기기에 저장.
 */

// ---------- 저장소 ----------
const LS = { events: 'cake.events', queue: 'cake.queue', cfg: 'cake.cfg', who: 'cake.who', seq: 'cake.seq', ui: 'cake.ui' };
const load = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { toast('저장 공간이 부족합니다. 사진 수를 줄여 주세요.'); } };

let events = load(LS.events, []);
let queue = load(LS.queue, []);
let cfg = load(LS.cfg, {});
let who = load(LS.who, '');
let ui = Object.assign({ cat: 'all', day: null }, load(LS.ui, {}), { tab: 'stock' }); // 열 때는 항상 재고 탭
let syncState = 'local';

// ---------- 날짜 ----------
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T00:00:00'); d.setDate(d.getDate() + n); return ymd(d); };
const WD = ['일', '월', '화', '수', '목', '금', '토'];
const fmtDay = s => { const d = new Date(s + 'T00:00:00'); return `${d.getMonth() + 1}/${d.getDate()}(${WD[d.getDay()]})`; };
const relDay = s => { const t = today(); if (s === t) return '오늘'; if (s === addDays(t, 1)) return '내일'; if (s === addDays(t, -1)) return '어제'; return fmtDay(s); };
const fmtTs = ts => { const d = new Date(ts); return `${d.getMonth() + 1}/${d.getDate()} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
const won = n => n == null || n === '' ? '' : Number(n).toLocaleString('ko-KR') + '원';
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const CAT = { season: '시즌', whole: '홀케이크', slice: '조각' };

// ---------- 이벤트 ----------
function emit(type, data, msg) {
  const e = { id: uid(), type, data, who: who || '이름없음', ts: Date.now() };
  events.push(e); queue.push(e);
  save(LS.events, events); save(LS.queue, queue);
  render();
  sync();
  if (msg) toast(msg, () => emit('void', { eventId: e.id }, '되돌렸습니다'));
  return e;
}

// 이벤트 → 현재 상태
function compute() {
  const voided = new Set(events.filter(e => e.type === 'void').map(e => e.data.eventId));
  const unvoided = new Set(events.filter(e => e.type === 'unvoid').map(e => e.data.eventId));
  const isVoid = id => voided.has(id) && !unvoided.has(id);
  const evs = events.filter(e => e.type !== 'void' && e.type !== 'unvoid' && !isVoid(e.id)).sort((a, b) => a.ts - b.ts);

  const cakes = new Map();
  (window.SEED_CAKES || []).forEach((c, i) => cakes.set(c.id, { ...c, active: true, order: i }));
  const orders = new Map();
  const resv = new Map();
  const adj = [];

  for (const e of evs) {
    const d = e.data || {};
    switch (e.type) {
      case 'cake': { const prev = cakes.get(d.id) || { order: 1000 + cakes.size, active: true }; cakes.set(d.id, { ...prev, ...d }); break; }
      case 'order': orders.set(d.id, { ...d, status: 'open', received: 0, by: e.who, ts: e.ts }); break;
      case 'order_receive': { const o = orders.get(d.id); if (o) { o.status = 'done'; o.received = d.qty; o.recvTs = e.ts; o.recvBy = e.who; } break; }
      case 'order_cancel': { const o = orders.get(d.id); if (o) o.status = 'cancel'; break; }
      case 'adj': adj.push({ ...d, ts: e.ts, who: e.who }); break;
      case 'resv': resv.set(d.id, { ...d, status: 'pending', by: e.who, ts: e.ts }); break;
      case 'resv_edit': { const r = resv.get(d.id); if (r) Object.assign(r, d.patch); break; }
      case 'resv_status': { const r = resv.get(d.id); if (r) { r.status = d.status; r.statusTs = e.ts; r.statusBy = e.who; } break; }
    }
  }

  const t = today();
  const per = new Map();
  const P = id => { if (!per.has(id)) per.set(id, { onHand: 0, todayResv: 0, overdue: 0, futureResv: 0, incoming: 0, sold: 0, waste: 0 }); return per.get(id); };
  for (const o of orders.values()) {
    if (o.status === 'done') P(o.cakeId).onHand += Number(o.received) || 0;
    if (o.status === 'open') P(o.cakeId).incoming += Number(o.qty) || 0;
  }
  for (const a of adj) {
    const p = P(a.cakeId); p.onHand += a.delta;
    if (a.reason === 'sale' && a.ts >= new Date(t + 'T00:00:00').getTime()) p.sold -= a.delta;
    if (a.reason === 'waste' && a.ts >= new Date(t + 'T00:00:00').getTime()) p.waste -= a.delta;
  }
  for (const r of resv.values()) {
    const p = P(r.cakeId); const q = Number(r.qty) || 0;
    if (r.status === 'picked') p.onHand -= q;
    if (r.status === 'pending') {
      if (r.date === t) p.todayResv += q;
      else if (r.date < t) p.overdue += q;
      else p.futureResv += q;
    }
  }
  for (const [id, p] of per) p.available = p.onHand - p.todayResv - p.overdue;
  return { cakes, orders, resv, adj, per, evs, isVoid, voided };
}
let S = compute();

// 날짜별 예약 대비 부족 예측: 지금 재고 + 그날까지 입고 예정 − 그날까지 픽업 예정(지난 미픽업 포함)
function shortages(days = 10) {
  const t = today(); const out = [];
  for (const c of activeCakes()) {
    const p = S.per.get(c.id); if (!p) continue;
    let firstShort = null;
    for (let i = 0; i < days; i++) {
      const D = addDays(t, i);
      let proj = p.onHand;
      for (const o of S.orders.values()) if (o.cakeId === c.id && o.status === 'open' && o.arrive <= D) proj += Number(o.qty) || 0;
      for (const r of S.resv.values()) if (r.cakeId === c.id && r.status === 'pending' && r.date <= D) proj -= Number(r.qty) || 0;
      if (proj < 0) { firstShort = { cake: c, date: D, need: -proj }; break; }
    }
    if (firstShort) out.push(firstShort);
  }
  return out.sort((a, b) => a.date.localeCompare(b.date));
}

const activeCakes = () => [...S.cakes.values()].filter(c => c.active !== false).sort((a, b) => a.order - b.order);
const cakeName = id => S.cakes.get(id)?.name || '(삭제된 케이크)';
const per = id => S.per.get(id) || { onHand: 0, todayResv: 0, overdue: 0, futureResv: 0, incoming: 0, available: 0, sold: 0, waste: 0 };

function photoHTML(c) {
  const src = c?.photo || c?.img;
  if (src) return `<img src="${src}" alt="${esc(c.name)}" loading="lazy">`;
  // 사진 없는 케이크: 글자 대신 케이크 그림(색은 이름마다 다르게)
  const hue = [...(c?.name || '?')].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) % 360, 7);
  return `<div class="ph-empty" style="background:hsl(${hue} 55% 92%)"><svg viewBox="0 0 64 48" aria-hidden="true"><rect x="12" y="22" width="40" height="18" rx="3" fill="hsl(${hue} 45% 52%)"/><rect x="12" y="22" width="40" height="5" rx="2" fill="#fff" opacity=".85"/><rect x="18" y="12" width="28" height="11" rx="3" fill="hsl(${hue} 45% 62%)"/><circle cx="25" cy="11" r="3" fill="#e0384f"/><circle cx="32" cy="10" r="3" fill="#e0384f"/><circle cx="39" cy="11" r="3" fill="#e0384f"/><rect x="8" y="40" width="48" height="3" rx="1.5" fill="hsl(${hue} 30% 70%)"/></svg></div>`;
}

// ---------- 화면 ----------
const $ = s => document.querySelector(s);
const view = $('#view');

function render() {
  S = compute();
  $('#today').textContent = `${fmtDay(today())} · ${who ? esc(who) : '이름 미설정'}`;
  document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.tab === ui.tab));
  renderSync();
  ({ stock: vStock, resv: vResv, order: vOrder, log: vLog, set: vSet })[ui.tab]();
  save(LS.ui, { tab: ui.tab, cat: ui.cat });
}

function renderSync() {
  const b = $('#syncBadge');
  const q = queue.length;
  if (!cfg.url) { b.className = 'sync off'; b.textContent = '이 기기에 저장'; }
  else if (syncState === 'err') { b.className = 'sync err'; b.textContent = q ? `전송 대기 ${q}` : '연결 오류'; }
  else { b.className = 'sync on'; b.textContent = q ? `전송 중 ${q}` : '공유 중 ✓'; }
}

// --- 재고 탭
function vStock() {
  const cakes = activeCakes();
  const cats = ['all', 'season', 'whole', 'slice'];
  const list = cakes.filter(c => ui.cat === 'all' || c.cat === ui.cat || (ui.cat === 'resv' && (() => { const p = per(c.id); return p.todayResv + p.overdue + p.futureResv > 0; })()));
  const tot = cakes.reduce((a, c) => { const p = per(c.id); a.on += Math.max(0, p.onHand); a.r += p.todayResv + p.overdue; a.all += p.todayResv + p.overdue + p.futureResv; a.in += p.incoming; return a; }, { on: 0, r: 0, all: 0, in: 0 });
  const resvCount = [...S.resv.values()].filter(r => r.status === 'pending').length;
  const overdue = [...S.resv.values()].filter(r => r.status === 'pending' && r.date < today());
  const short = shortages();

  let h = `<div class="summary four">
    <div class="stat"><b>${tot.on}</b><span>매장 재고</span></div>
    <div class="stat acc" data-go="resv"><b>${tot.all}</b><span>예약 대기 (${resvCount}건)</span></div>
    <div class="stat ${tot.r ? 'warn' : ''}" data-go="resv"><b>${tot.r}</b><span>오늘 픽업</span></div>
    <div class="stat"><b>${tot.in}</b><span>입고 예정</span></div></div>`;
  if (overdue.length) h += `<div class="alert warn">지난 날짜 미픽업 예약 ${overdue.length}건 — 예약 탭에서 픽업/노쇼 처리해 주세요.</div>`;
  if (short.length) h += `<div class="alert bad"><b>예약 대비 부족</b> (발주 필요)<ul>${short.slice(0, 6).map(s => `<li>${relDay(s.date)}까지 ${esc(s.cake.name)} <b>${s.need}개</b> 부족</li>`).join('')}</ul></div>`;

  h += `<div class="chips">${cats.map(k => `<button class="chip ${ui.cat === k ? 'on' : ''}" data-cat="${k}">${k === 'all' ? '전체' : CAT[k]}</button>`).join('')}<button class="chip ${ui.cat === 'resv' ? 'on' : ''}" data-cat="resv">예약 있는 것<span class="n">${cakes.filter(c => { const p = per(c.id); return p.todayResv + p.overdue + p.futureResv > 0; }).length}</span></button></div>`;
  if (!list.length) h += `<div class="empty">케이크가 없습니다. 설정 → 케이크 목록에서 추가하세요.</div>`;
  h += `<div class="grid">${list.map(c => {
    const p = per(c.id);
    const cls = p.available < 0 ? 'neg' : p.available === 0 ? 'zero' : '';
    return `<div class="cake" data-cake="${c.id}">
      <div class="ph">${photoHTML(c)}<span class="badge">${CAT[c.cat] || ''}</span></div>
      <div class="body">
        <div class="nm">${esc(c.name)}</div>
        <div class="big ${cls}"><b>${p.available}</b><span>판매 가능</span></div>
        <div class="meta"><span>매장 ${p.onHand}</span>${p.incoming ? `<span class="in">입고예정 ${p.incoming}</span>` : ''}</div>
        <div class="rv ${p.todayResv + p.overdue + p.futureResv ? 'has' : ''}">예약 <b>${p.todayResv + p.overdue + p.futureResv}</b>개${p.todayResv + p.overdue + p.futureResv ? ` <span>오늘 ${p.todayResv + p.overdue} · 이후 ${p.futureResv}</span>` : ''}</div>
        <div class="acts"><button class="btn sm" data-sale="${c.id}">−1 판매</button><button class="btn sm ghost" data-detail="${c.id}">더보기</button></div>
      </div></div>`;
  }).join('')}</div>`;
  view.innerHTML = h;
  view.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { ui.cat = b.dataset.cat; render(); });
  view.querySelectorAll('[data-go]').forEach(b => b.onclick = () => { ui.tab = b.dataset.go; ui.day = today(); render(); window.scrollTo(0, 0); });
  view.querySelectorAll('[data-sale]').forEach(b => b.onclick = ev => { ev.stopPropagation(); const id = b.dataset.sale; emit('adj', { cakeId: id, delta: -1, reason: 'sale' }, `${cakeName(id)} 1개 판매`); });
  view.querySelectorAll('[data-detail]').forEach(b => b.onclick = ev => { ev.stopPropagation(); cakeSheet(b.dataset.detail); });
  view.querySelectorAll('.cake .ph').forEach(b => b.onclick = () => cakeSheet(b.closest('.cake').dataset.cake));
}

function cakeSheet(id) {
  const c = S.cakes.get(id); const p = per(id);
  const rs = [...S.resv.values()].filter(r => r.cakeId === id && r.status === 'pending').sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  const os = [...S.orders.values()].filter(o => o.cakeId === id && o.status === 'open').sort((a, b) => a.arrive.localeCompare(b.arrive));
  openSheet(`${esc(c.name)}`, `
    <div class="summary">
      <div class="stat"><b>${p.onHand}</b><span>매장 재고</span></div>
      <div class="stat"><b>${p.todayResv + p.overdue}</b><span>오늘 픽업</span></div>
      <div class="stat"><b>${p.available}</b><span>판매 가능</span></div></div>
    <p class="small muted">오늘 판매 ${p.sold} · 폐기 ${p.waste}${c.price ? ` · ${won(c.price)}` : ''}</p>
    <h2>수량 바꾸기</h2>
    <div class="row" style="margin-bottom:8px"><div class="stepper"><button data-s="-1">−</button><input id="adjN" type="number" inputmode="numeric" value="1" min="1"><button data-s="1">+</button></div><span class="small muted">개</span></div>
    <div class="row wrap">
      <button class="btn" data-r="sale">판매</button>
      <button class="btn" data-r="waste">폐기</button>
      <button class="btn" data-r="plus">추가 입고(발주 외)</button>
      <button class="btn" data-r="count">실재고로 맞추기</button>
    </div>
    <p class="small muted">실재고로 맞추기: 위 숫자를 지금 매장에 실제 있는 개수로 입력하세요.</p>
    <h2>남은 예약 ${rs.length ? `(${rs.reduce((a, r) => a + Number(r.qty), 0)}개)` : ''}</h2>
    ${rs.length ? `<div class="list">${rs.map(r => `<div class="item"><div class="s"><b>${relDay(r.date)} ${esc(r.time || '')}</b> · ${esc(r.name)} · ${r.qty}개</div></div>`).join('')}</div>` : '<p class="muted small">없음</p>'}
    <h2>입고 예정</h2>
    ${os.length ? `<div class="list">${os.map(o => `<div class="item"><div class="s"><b>${relDay(o.arrive)}</b> 도착 예정 · ${o.qty}개 (${fmtDay(o.date)} 발주)</div></div>`).join('')}</div>` : '<p class="muted small">없음</p>'}
  `, root => {
    const n = root.querySelector('#adjN');
    root.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { n.value = Math.max(0, (+n.value || 0) + (+b.dataset.s)); });
    root.querySelectorAll('[data-r]').forEach(b => b.onclick = () => {
      const q = Math.max(0, parseInt(n.value, 10) || 0); const r = b.dataset.r;
      if (r === 'count') { const d = q - per(id).onHand; if (!d) return toast('이미 같은 수량입니다'); emit('adj', { cakeId: id, delta: d, reason: 'count' }, `${c.name} 실재고 ${q}개로 맞춤`); }
      else { if (!q) return; const d = r === 'plus' ? q : -q; emit('adj', { cakeId: id, delta: d, reason: r }, `${c.name} ${({ sale: '판매', waste: '폐기', plus: '추가 입고' })[r]} ${q}개`); }
      closeSheet();
    });
  });
}

// --- 예약 탭
function vResv() {
  const t = today();
  if (!ui.day) ui.day = t;
  const all = [...S.resv.values()];
  const pendingOn = d => all.filter(r => r.date === d && r.status === 'pending').reduce((a, r) => a + Number(r.qty), 0);
  const days = []; for (let i = -1; i < 21; i++) days.push(addDays(t, i));
  const overdue = all.filter(r => r.status === 'pending' && r.date < t).sort((a, b) => a.date.localeCompare(b.date));

  const pend = all.filter(r => r.status === 'pending');
  const byCakeAll = {}; pend.forEach(r => byCakeAll[r.cakeId] = (byCakeAll[r.cakeId] || 0) + Number(r.qty));
  let h = `<div class="alert info" style="margin-bottom:8px"><b>현재 예약 대기 ${pend.length}건 · 케이크 ${pend.reduce((a, r) => a + Number(r.qty), 0)}개</b>${Object.keys(byCakeAll).length ? `<div class="chips" style="padding:6px 0 0">${Object.entries(byCakeAll).sort((a, b) => b[1] - a[1]).map(([id, n]) => `<span class="chip">${esc(cakeName(id))}<span class="n">${n}</span></span>`).join('')}</div>` : ''}</div>
  <div class="days">${days.map(d => { const dd = new Date(d + 'T00:00:00'); const c = pendingOn(d);
    return `<button class="day ${ui.day === d ? 'on' : ''}" data-day="${d}">${d === t ? '오늘' : WD[dd.getDay()]}<b>${dd.getDate()}</b><span class="c">${c ? c + '개' : ''}</span></button>`; }).join('')}</div>`;
  h += `<div class="row" style="margin-bottom:8px"><input type="date" id="dayPick" value="${ui.day}" class="btn sm"><span class="spacer"></span><input id="q" placeholder="이름·전화 검색" class="btn sm" style="width:140px;font-weight:400" value="${esc(ui.q || '')}"></div>`;

  if (overdue.length && ui.day >= t && !ui.q) h += `<div class="alert warn">지난 날짜 미처리 ${overdue.length}건<div class="list" style="margin-top:6px">${overdue.map(resvItem).join('')}</div></div>`;

  let list;
  if (ui.q) { const q = ui.q.trim(); list = all.filter(r => (r.name + (r.phone || '')).includes(q)).sort((a, b) => b.date.localeCompare(a.date)); h += `<h2>검색 결과 ${list.length}건</h2>`; }
  else {
    list = all.filter(r => r.date === ui.day).sort((a, b) => ((a.status !== 'pending') - (b.status !== 'pending')) || (a.time || '').localeCompare(b.time || ''));
    const byCake = {}; list.filter(r => r.status === 'pending').forEach(r => byCake[r.cakeId] = (byCake[r.cakeId] || 0) + Number(r.qty));
    h += `<h2>${relDay(ui.day)} 예약 ${list.filter(r => r.status === 'pending').length}건</h2>`;
    if (Object.keys(byCake).length) h += `<div class="chips">${Object.entries(byCake).map(([id, n]) => `<span class="chip">${esc(cakeName(id))}<span class="n">${n}</span></span>`).join('')}</div>`;
  }
  h += list.length ? `<div class="list">${list.map(resvItem).join('')}</div>` : `<div class="empty">예약이 없습니다</div>`;
  h += `<button class="fab" id="addResv">＋ 예약 등록</button>`;
  view.innerHTML = h;
  view.querySelectorAll('[data-day]').forEach(b => b.onclick = () => { ui.day = b.dataset.day; ui.q = ''; render(); });
  $('#dayPick').onchange = e => { ui.day = e.target.value || t; render(); };
  const qi = $('#q'); qi.oninput = () => { ui.q = qi.value; clearTimeout(qi._t); qi._t = setTimeout(() => { render(); const n = $('#q'); n.focus(); n.setSelectionRange(n.value.length, n.value.length); }, 350); };
  $('#addResv').onclick = () => resvForm();
  bindResvActions(view);
}

function resvItem(r) {
  const c = S.cakes.get(r.cakeId);
  const st = { pending: '', picked: '<span class="tag ok">픽업 완료</span>', cancel: '<span class="tag">취소</span>', noshow: '<span class="tag bad">노쇼</span>' }[r.status];
  return `<div class="item ${r.status !== 'pending' ? 'done' : ''}">
    <div class="hd"><div class="time">${esc(r.time || '--:--')}</div><div class="thumb">${photoHTML(c)}</div>
      <div style="flex:1;min-width:0"><div class="t">${esc(cakeName(r.cakeId))} × ${r.qty} ${st}</div>
      <div class="s">${relDay(r.date)} · ${esc(r.name)}${r.phone ? ' · ' + esc(r.phone) : ''} ${r.paid ? '<span class="tag ok">결제완료</span>' : '<span class="tag warn">미결제</span>'} ${r.source ? `<span class="tag acc">${esc(r.source)}</span>` : ''}</div>
      ${r.memo ? `<div class="s">메모: ${esc(r.memo)}</div>` : ''}</div></div>
    <div class="acts">${r.status === 'pending'
      ? `<button class="btn sm ok" data-pick="${r.id}">픽업 완료</button><button class="btn sm" data-edit="${r.id}">수정</button><button class="btn sm ghost" data-noshow="${r.id}">노쇼</button><button class="btn sm danger" data-cancel="${r.id}">취소</button>${r.phone ? `<a class="btn sm ghost" href="tel:${esc(r.phone)}" style="text-decoration:none">전화</a>` : ''}`
      : `<button class="btn sm ghost" data-reopen="${r.id}">대기로 되돌리기</button>`}</div></div>`;
}

function bindResvActions(root) {
  const nm = id => { const r = S.resv.get(id); return `${r.name} ${cakeName(r.cakeId)} ${r.qty}개`; };
  root.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
    const r = S.resv.get(b.dataset.pick); const p = per(r.cakeId);
    if (p.onHand < Number(r.qty) && !confirm(`매장 재고가 ${p.onHand}개뿐입니다. 그래도 픽업 처리할까요?\n(재고가 마이너스로 표시됩니다)`)) return;
    emit('resv_status', { id: r.id, status: 'picked' }, `${nm(r.id)} 픽업 완료`);
  });
  root.querySelectorAll('[data-noshow]').forEach(b => b.onclick = () => emit('resv_status', { id: b.dataset.noshow, status: 'noshow' }, `${nm(b.dataset.noshow)} 노쇼 처리`));
  root.querySelectorAll('[data-cancel]').forEach(b => b.onclick = () => { if (confirm('예약을 취소할까요?')) emit('resv_status', { id: b.dataset.cancel, status: 'cancel' }, `${nm(b.dataset.cancel)} 예약 취소`); });
  root.querySelectorAll('[data-reopen]').forEach(b => b.onclick = () => emit('resv_status', { id: b.dataset.reopen, status: 'pending' }, '예약 대기로 되돌림'));
  root.querySelectorAll('[data-edit]').forEach(b => b.onclick = () => resvForm(S.resv.get(b.dataset.edit)));
}

function cakePicker(sel) {
  return `<div class="pick" id="pick">${activeCakes().map(c => `<button type="button" data-c="${c.id}" class="${sel === c.id ? 'on' : ''}"><div class="ph">${photoHTML(c)}</div><span>${esc(c.name)}</span></button>`).join('')}</div>`;
}

function resvForm(r) {
  const editing = !!r;
  r = r || { cakeId: '', qty: 1, date: ui.day && ui.day >= today() ? ui.day : today(), time: '', name: '', phone: '', memo: '', paid: false, source: '전화' };
  openSheet(editing ? '예약 수정' : '예약 등록', `
    <div class="field"><label>케이크</label>${cakePicker(r.cakeId)}</div>
    <div class="two">
      <div class="field"><label>픽업 날짜</label><input type="date" id="fDate" value="${r.date}"></div>
      <div class="field"><label>픽업 시간</label><input type="time" id="fTime" value="${esc(r.time)}" step="600"></div>
    </div>
    <div class="two">
      <div class="field"><label>예약자</label><input id="fName" value="${esc(r.name)}" placeholder="이름"></div>
      <div class="field"><label>전화번호</label><input id="fPhone" type="tel" inputmode="tel" value="${esc(r.phone)}" placeholder="010-"></div>
    </div>
    <div class="two">
      <div class="field"><label>수량</label><div class="stepper"><button type="button" data-s="-1">−</button><input id="fQty" type="number" inputmode="numeric" value="${r.qty}" min="1"><button type="button" data-s="1">+</button></div></div>
      <div class="field"><label>경로</label><select id="fSrc">${['전화', '매장 방문', '투썸하트 앱', '기타'].map(s => `<option ${r.source === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div>
    </div>
    <div class="field"><label><input type="checkbox" id="fPaid" ${r.paid ? 'checked' : ''}> 결제 완료</label></div>
    <div class="field"><label>메모 (초·문구·포장 등)</label><textarea id="fMemo">${esc(r.memo)}</textarea></div>
    <p class="small" id="fHint"></p>
    <button class="btn pri wide" id="fSave">${editing ? '수정 저장' : '예약 저장'}</button>
  `, root => {
    let cakeId = r.cakeId;
    const hint = () => {
      const h = root.querySelector('#fHint'); if (!cakeId) { h.textContent = ''; return; }
      const D = root.querySelector('#fDate').value; const p = per(cakeId);
      const resvSame = [...S.resv.values()].filter(x => x.cakeId === cakeId && x.status === 'pending' && x.date === D && x.id !== r.id).reduce((a, x) => a + Number(x.qty), 0);
      const inc = [...S.orders.values()].filter(o => o.cakeId === cakeId && o.status === 'open' && o.arrive <= D).reduce((a, o) => a + Number(o.qty), 0);
      h.innerHTML = `<span class="muted">${relDay(D)} 이 케이크 기존 예약 ${resvSame}개 · 현재 매장 ${p.onHand}개 · 그날까지 입고 예정 ${inc}개</span>`;
    };
    root.querySelectorAll('#pick button').forEach(b => b.onclick = () => { cakeId = b.dataset.c; root.querySelectorAll('#pick button').forEach(x => x.classList.toggle('on', x === b)); hint(); });
    root.querySelector('#fDate').onchange = hint; hint();
    const q = root.querySelector('#fQty');
    root.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { q.value = Math.max(1, (+q.value || 1) + (+b.dataset.s)); });
    root.querySelector('#fSave').onclick = () => {
      const v = {
        cakeId, qty: Math.max(1, parseInt(q.value, 10) || 1), date: root.querySelector('#fDate').value, time: root.querySelector('#fTime').value,
        name: root.querySelector('#fName').value.trim(), phone: root.querySelector('#fPhone').value.trim(), memo: root.querySelector('#fMemo').value.trim(),
        paid: root.querySelector('#fPaid').checked, source: root.querySelector('#fSrc').value,
      };
      if (!v.cakeId) return toast('케이크를 골라 주세요');
      if (!v.date) return toast('픽업 날짜를 넣어 주세요');
      if (!v.name) return toast('예약자 이름을 넣어 주세요');
      if (editing) emit('resv_edit', { id: r.id, patch: v }, '예약 수정됨');
      else emit('resv', { id: uid(), ...v }, `${v.name} ${cakeName(v.cakeId)} ${v.qty}개 예약`);
      ui.day = v.date; ui.q = '';
      closeSheet(); render();
    };
  });
}

// --- 발주 탭
function vOrder() {
  const open = [...S.orders.values()].filter(o => o.status === 'open');
  const groups = {}; open.forEach(o => { const k = o.arrive; (groups[k] = groups[k] || []).push(o); });
  const short = shortages(14);
  let h = '';
  if (short.length) h += `<div class="alert bad"><b>예약 대비 부족 — 이만큼 더 발주해야 합니다</b><table class="short">${short.map(s => `<tr><td>${relDay(s.date)}까지</td><td>${esc(s.cake.name)}</td><td>${s.need}개</td></tr>`).join('')}</table></div>`;
  else h += `<div class="alert info">앞으로 14일 예약은 현재 재고·입고 예정으로 모두 충당됩니다.</div>`;
  h += `<button class="btn pri wide" id="newOrder">＋ 본사 발주 기록하기</button>`;
  h += `<h2>입고 대기</h2>`;
  const keys = Object.keys(groups).sort();
  if (!keys.length) h += `<div class="empty">입고 대기 중인 발주가 없습니다</div>`;
  for (const k of keys) {
    const g = groups[k].sort((a, b) => (S.cakes.get(a.cakeId)?.order ?? 0) - (S.cakes.get(b.cakeId)?.order ?? 0));
    const late = k < today();
    h += `<div class="item" style="margin-bottom:8px"><div class="row"><div class="t">${relDay(k)} 도착 예정 ${late ? '<span class="tag bad">지연</span>' : ''}</div><span class="spacer"></span><span class="small muted">${g.reduce((a, o) => a + Number(o.qty), 0)}개</span></div>
      <div class="olist">${g.map(o => `<div class="orow"><div class="thumb" style="width:34px;height:34px;border-radius:7px;overflow:hidden">${photoHTML(S.cakes.get(o.cakeId))}</div><div class="nm">${esc(cakeName(o.cakeId))}<span class="hint" style="color:var(--mute);font-weight:400">${fmtDay(o.date)} 발주 · ${esc(o.by)}</span></div><b>${o.qty}</b>
        <button class="btn sm ok" data-recv="${o.id}">입고</button><button class="btn sm ghost" data-ocancel="${o.id}">×</button></div>`).join('')}</div>
      <div class="acts"><button class="btn sm ok" data-recvall="${k}">전부 입고 확인</button></div></div>`;
  }
  const done = [...S.orders.values()].filter(o => o.status === 'done').sort((a, b) => b.recvTs - a.recvTs).slice(0, 15);
  if (done.length) h += `<h2>최근 입고</h2><div class="list">${done.map(o => `<div class="item done"><div class="s">${fmtTs(o.recvTs)} · ${esc(cakeName(o.cakeId))} <b>${o.received}개</b> 입고${Number(o.received) !== Number(o.qty) ? ` <span class="tag warn">발주 ${o.qty}</span>` : ''} · ${esc(o.recvBy)}</div></div>`).join('')}</div>`;
  view.innerHTML = h;
  $('#newOrder').onclick = orderForm;
  view.querySelectorAll('[data-recv]').forEach(b => b.onclick = () => {
    const o = S.orders.get(b.dataset.recv);
    openSheet('입고 확인', `<p><b>${esc(cakeName(o.cakeId))}</b> · 발주 ${o.qty}개</p>
      <div class="field"><label>실제 들어온 수량</label><div class="stepper" style="width:max-content"><button type="button" data-s="-1">−</button><input id="rq" type="number" inputmode="numeric" value="${o.qty}" min="0"><button type="button" data-s="1">+</button></div></div>
      <button class="btn ok wide" id="rqSave">입고 처리</button>`, root => {
      const q = root.querySelector('#rq');
      root.querySelectorAll('[data-s]').forEach(x => x.onclick = () => { q.value = Math.max(0, (+q.value || 0) + (+x.dataset.s)); });
      root.querySelector('#rqSave').onclick = () => { const n = parseInt(q.value, 10); if (isNaN(n) || n < 0) return toast('숫자를 넣어 주세요');
        closeSheet(); emit('order_receive', { id: o.id, qty: n }, `${cakeName(o.cakeId)} ${n}개 입고`); };
    });
  });
  view.querySelectorAll('[data-recvall]').forEach(b => b.onclick = () => {
    const g = groups[b.dataset.recvall];
    if (!confirm(`${g.length}종 ${g.reduce((a, o) => a + Number(o.qty), 0)}개를 발주 수량 그대로 입고 처리할까요?`)) return;
    g.forEach(o => emit('order_receive', { id: o.id, qty: Number(o.qty) }));
    toast(`${g.length}종 입고 완료`);
  });
  view.querySelectorAll('[data-ocancel]').forEach(b => b.onclick = () => { const o = S.orders.get(b.dataset.ocancel); if (confirm(`${cakeName(o.cakeId)} ${o.qty}개 발주를 취소할까요?`)) emit('order_cancel', { id: o.id }, '발주 취소'); });
}

function orderForm() {
  const t = today();
  let arrive = addDays(t, 1);
  const body = () => {
    const short = Object.fromEntries(shortages(14).filter(s => s.date <= arrive).map(s => [s.cake.id, s.need]));
    return activeCakes().map(c => {
      const resvDay = [...S.resv.values()].filter(r => r.cakeId === c.id && r.status === 'pending' && r.date === arrive).reduce((a, r) => a + Number(r.qty), 0);
      const hint = [resvDay ? `${relDay(arrive)} 예약 ${resvDay}` : '', short[c.id] ? `부족 ${short[c.id]}` : '', `재고 ${per(c.id).onHand}`].filter(Boolean).join(' · ');
      return `<div class="orow"><div class="thumb" style="width:38px;height:38px;border-radius:8px;overflow:hidden">${photoHTML(c)}</div><div class="nm">${esc(c.name)}<span class="hint" ${short[c.id] ? '' : 'style="color:var(--mute);font-weight:400"'}>${hint}</span></div>
        <div class="stepper"><button type="button" data-d="-1" data-id="${c.id}">−</button><input type="number" inputmode="numeric" min="0" value="${short[c.id] || 0}" data-q="${c.id}"><button type="button" data-d="1" data-id="${c.id}">+</button></div></div>`;
    }).join('');
  };
  openSheet('본사 발주 기록', `
    <p class="small muted">본사에 넣은 발주를 그대로 기록합니다. 예약 부족분은 자동으로 채워져 있습니다.</p>
    <div class="two">
      <div class="field"><label>발주일</label><input type="date" id="oDate" value="${t}"></div>
      <div class="field"><label>입고 예정일</label><input type="date" id="oArr" value="${arrive}"></div>
    </div>
    <div class="olist" id="oList">${body()}</div>
    <div class="field" style="margin-top:10px"><label>메모</label><input id="oMemo" placeholder="선택"></div>
    <button class="btn pri wide" id="oSave">발주 저장</button>
  `, root => {
    const bind = () => root.querySelectorAll('[data-d]').forEach(b => b.onclick = () => { const i = root.querySelector(`[data-q="${b.dataset.id}"]`); i.value = Math.max(0, (+i.value || 0) + (+b.dataset.d)); });
    bind();
    root.querySelector('#oArr').onchange = e => {
      arrive = e.target.value || arrive; root.querySelector('#oList').innerHTML = body(); bind();
    };
    root.querySelector('#oSave').onclick = () => {
      const date = root.querySelector('#oDate').value || t; const arr = root.querySelector('#oArr').value || arrive; const memo = root.querySelector('#oMemo').value.trim();
      const lines = [...root.querySelectorAll('[data-q]')].map(i => ({ cakeId: i.dataset.q, qty: parseInt(i.value, 10) || 0 })).filter(l => l.qty > 0);
      if (!lines.length) return toast('수량을 1개 이상 넣어 주세요');
      const batch = uid();
      lines.forEach(l => emit('order', { id: uid(), batch, cakeId: l.cakeId, qty: l.qty, date, arrive: arr, memo }));
      toast(`발주 ${lines.length}종 ${lines.reduce((a, l) => a + l.qty, 0)}개 기록`);
      closeSheet();
    };
  });
}

// --- 기록 탭
function describe(e) {
  const d = e.data || {};
  switch (e.type) {
    case 'adj': return `${cakeName(d.cakeId)} ${({ sale: '판매', waste: '폐기', plus: '추가 입고', count: '실재고 조정' })[d.reason] || '조정'} ${d.delta > 0 ? '+' : ''}${d.delta}`;
    case 'order': return `발주 · ${cakeName(d.cakeId)} ${d.qty}개 (${fmtDay(d.arrive)} 도착 예정)`;
    case 'order_receive': { const o = S.orders.get(d.id); return `입고 · ${o ? cakeName(o.cakeId) : ''} ${d.qty}개`; }
    case 'order_cancel': { const o = S.orders.get(d.id); return `발주 취소 · ${o ? cakeName(o.cakeId) + ' ' + o.qty + '개' : ''}`; }
    case 'resv': return `예약 등록 · ${d.name} ${cakeName(d.cakeId)} ${d.qty}개 (${fmtDay(d.date)} ${d.time || ''})`;
    case 'resv_edit': { const r = S.resv.get(d.id); return `예약 수정 · ${r ? r.name : ''}`; }
    case 'resv_status': { const r = S.resv.get(d.id); return `예약 ${({ picked: '픽업 완료', cancel: '취소', noshow: '노쇼', pending: '대기로 되돌림' })[d.status]} · ${r ? r.name + ' ' + cakeName(r.cakeId) : ''}`; }
    case 'cake': return `케이크 목록 수정 · ${d.name || cakeName(d.id)}${d.photo ? ' (사진)' : ''}${d.active === false ? ' 숨김' : ''}`;
    default: return e.type;
  }
}
function vLog() {
  const list = events.filter(e => e.type !== 'void' && e.type !== 'unvoid').sort((a, b) => b.ts - a.ts).slice(0, 300);
  let h = `<h2>작업 기록</h2><p class="small muted">누가 언제 무엇을 했는지 전부 남습니다. 실수한 작업은 '되돌리기'를 누르세요.</p>`;
  if (!list.length) h += `<div class="empty">아직 기록이 없습니다</div>`;
  h += list.map(e => { const v = S.isVoid(e.id);
    return `<div class="logi ${v ? 'void' : ''}"><div style="flex:1"><div>${esc(describe(e))}</div><div class="w">${fmtTs(e.ts)} · ${esc(e.who)}</div></div>
      ${v ? `<button class="btn sm ghost" data-unvoid="${e.id}" style="text-decoration:none">복구</button>` : `<button class="btn sm ghost" data-void="${e.id}">되돌리기</button>`}</div>`; }).join('');
  view.innerHTML = h;
  view.querySelectorAll('[data-void]').forEach(b => b.onclick = () => emit('void', { eventId: b.dataset.void }, '되돌렸습니다'));
  view.querySelectorAll('[data-unvoid]').forEach(b => b.onclick = () => emit('unvoid', { eventId: b.dataset.unvoid }, '복구했습니다'));
}

// --- 설정 탭
function vSet() {
  const cakes = [...S.cakes.values()].sort((a, b) => a.order - b.order);
  let h = `<h2>내 이름</h2>
    <div class="row"><input id="who" class="btn" style="flex:1;font-weight:400" value="${esc(who)}" placeholder="예: 사장님, 현호"><button class="btn pri" id="saveWho">저장</button></div>
    <p class="small muted">작업 기록에 이 이름이 남습니다.</p>

    <h2>매장 공유 (사장님·직원 같이 보기)</h2>`;
  if (cfg.url) {
    h += `<div class="alert info">공유 중 · 매장 코드 <b>${esc(cfg.store)}</b></div>
      <div class="row wrap"><button class="btn" id="shareLink">직원 초대 링크 복사</button><button class="btn" id="syncNow">지금 동기화</button><button class="btn danger" id="unlink">이 폰 연결 해제</button></div>
      <p class="small muted">초대 링크를 카톡으로 보내면, 받은 사람이 열기만 해도 같은 매장 데이터에 연결됩니다. 링크가 곧 열쇠이니 매장 사람에게만 보내세요.</p>`;
  } else {
    h += `<p class="small muted">지금은 이 기기에 저장됩니다. Supabase(무료)를 연결하면 모든 폰이 같은 재고를 봅니다. 초대 링크를 받았다면 그 링크로 열면 자동 연결됩니다.</p>
      <div class="field"><label>Supabase Project URL</label><input id="cUrl" placeholder="https://xxxx.supabase.co"></div>
      <div class="field"><label>anon public key</label><input id="cKey" placeholder="eyJ..."></div>
      <div class="field"><label>매장 코드 (12자 이상, 추측하기 어렵게)</label><input id="cStore" value="${esc(cfg.store || suggestCode())}"></div>
      <button class="btn pri wide" id="link">연결하기</button>`;
  }

  h += `<h2>케이크 목록</h2><p class="small muted">사진을 눌러 매장에서 직접 찍어 등록하세요. 안 파는 케이크는 숨기면 됩니다.</p>
    <button class="btn wide" id="addCake" style="margin-bottom:8px">＋ 케이크 추가</button>
    <div class="list">${cakes.map(c => `<div class="item ${c.active === false ? 'done' : ''}"><div class="hd"><div class="thumb" style="width:52px;height:52px">${photoHTML(c)}</div>
      <div style="flex:1;min-width:0"><div class="t">${esc(c.name)}</div><div class="s">${CAT[c.cat] || ''}${c.price ? ' · ' + won(c.price) : ''}${c.active === false ? ' · 숨김' : ''} ${c.check ? '<span class="tag warn">이름·가격 확인 필요</span>' : ''}${!c.photo && !c.img ? ' <span class="tag">사진 없음</span>' : ''}</div></div>
      <button class="btn sm" data-ec="${c.id}">수정</button></div></div>`).join('')}</div>

    <h2>백업</h2>
    <div class="row wrap"><button class="btn" id="exp">백업 파일 저장</button><label class="btn">백업 불러오기<input type="file" id="imp" accept="application/json" hidden></label></div>
    <p class="small muted" style="margin-top:14px">기본 케이크 목록 출처: 투썸플레이스 공식 홈페이지 신제품 소식(2026 홀리데이 9종) · 상시 메뉴는 매장 판매 목록에 맞게 수정하세요.</p>`;
  view.innerHTML = h;

  $('#saveWho').onclick = () => { who = $('#who').value.trim(); save(LS.who, who); toast('이름 저장'); render(); };
  if (cfg.url) {
    $('#shareLink').onclick = async () => {
      const link = location.origin + location.pathname + '#join=' + btoa(unescape(encodeURIComponent(JSON.stringify({ u: cfg.url, k: cfg.key, s: cfg.store }))));
      try { if (navigator.share) await navigator.share({ title: '케이크 재고 앱', text: '매장 케이크 재고 앱 초대 링크', url: link }); else { await navigator.clipboard.writeText(link); toast('링크를 복사했습니다'); } }
      catch { prompt('이 링크를 복사해서 보내세요', link); }
    };
    $('#syncNow').onclick = () => sync(true);
    $('#unlink').onclick = () => { if (!confirm('이 폰의 공유 연결을 해제할까요? (서버 데이터는 그대로 남습니다)')) return; cfg = {}; save(LS.cfg, cfg); render(); };
  } else {
    $('#link').onclick = async () => {
      const url = $('#cUrl').value.trim().replace(/\/+$/, ''); const key = $('#cKey').value.trim(); const store = $('#cStore').value.trim();
      if (!/^https:\/\/.+/.test(url) || key.length < 20) return toast('URL과 키를 확인해 주세요');
      if (store.length < 12) return toast('매장 코드는 12자 이상');
      await connect({ url, key, store });
    };
  }
  $('#addCake').onclick = () => cakeForm();
  view.querySelectorAll('[data-ec]').forEach(b => b.onclick = () => cakeForm(S.cakes.get(b.dataset.ec)));
  $('#exp').onclick = () => {
    const blob = new Blob([JSON.stringify({ app: 'cake-stock', v: 1, events }, null, 0)], { type: 'application/json' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `케이크재고-백업-${today()}.json`; a.click();
  };
  $('#imp').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (!Array.isArray(j.events)) throw 0; const have = new Set(events.map(x => x.id)); const add = j.events.filter(x => !have.has(x.id));
      events.push(...add); queue.push(...add); save(LS.events, events); save(LS.queue, queue); toast(`${add.length}건 불러옴`); render(); sync(); }
    catch { toast('백업 파일이 아닙니다'); }
  };
}

function suggestCode() { const a = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = 'store-'; for (let i = 0; i < 10; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }

function cakeForm(c) {
  const editing = !!c; c = c || { id: 'c-' + uid().slice(0, 8), name: '', cat: 'whole', price: '', photo: '' };
  let photo = c.photo || '';
  openSheet(editing ? '케이크 수정' : '케이크 추가', `
    <div class="field"><label>사진</label>
      <div class="row"><div class="thumb" id="pv" style="width:96px;height:96px;border-radius:12px;overflow:hidden">${photoHTML(c)}</div>
      <div style="display:flex;flex-direction:column;gap:6px"><label class="btn">사진 찍기 / 고르기<input type="file" id="pf" accept="image/*" hidden></label>${photo ? '<button class="btn ghost sm" id="pdel">사진 지우기</button>' : ''}</div></div></div>
    <div class="field"><label>이름</label><input id="kName" value="${esc(c.name)}"></div>
    <div class="two">
      <div class="field"><label>종류</label><select id="kCat">${Object.entries(CAT).map(([k, v]) => `<option value="${k}" ${c.cat === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
      <div class="field"><label>가격(원)</label><input id="kPrice" type="number" inputmode="numeric" value="${c.price ?? ''}"></div>
    </div>
    <button class="btn pri wide" id="kSave">저장</button>
    ${editing ? `<button class="btn ${c.active === false ? '' : 'danger'} wide" id="kHide" style="margin-top:8px">${c.active === false ? '다시 보이기' : '목록에서 숨기기'}</button>` : ''}
  `, root => {
    root.querySelector('#pf').onchange = async e => {
      const f = e.target.files[0]; if (!f) return;
      photo = await resize(f, 480); root.querySelector('#pv').innerHTML = `<img src="${photo}" alt="" style="width:100%;height:100%;object-fit:cover">`;
    };
    const pd = root.querySelector('#pdel'); if (pd) pd.onclick = () => { photo = ''; root.querySelector('#pv').innerHTML = photoHTML({ name: c.name, img: c.img }); };
    root.querySelector('#kSave').onclick = () => {
      const name = root.querySelector('#kName').value.trim(); if (!name) return toast('이름을 넣어 주세요');
      const pr = root.querySelector('#kPrice').value;
      const d = { id: c.id, name, cat: root.querySelector('#kCat').value, price: pr === '' ? null : Number(pr) };
      if (photo !== (c.photo || '')) d.photo = photo;
      if (!editing) d.active = true;
      if (editing && c.check) d.check = false; // 매장에서 저장하면 확인 끝난 것으로 본다
      emit('cake', d, `${name} 저장`); closeSheet();
    };
    const hb = root.querySelector('#kHide'); if (hb) hb.onclick = () => { emit('cake', { id: c.id, active: c.active === false }, c.active === false ? '다시 보이게 함' : '숨김 처리'); closeSheet(); };
  });
}

function resize(file, max) {
  return new Promise((res, rej) => {
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const cv = document.createElement('canvas'); cv.width = Math.round(img.width * s); cv.height = Math.round(img.height * s);
      cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(u);
      res(cv.toDataURL('image/jpeg', 0.72));
    };
    img.onerror = rej; img.src = u;
  });
}

// ---------- 시트·토스트 ----------
function openSheet(title, html, bind) {
  const sh = $('#sheet');
  sh.innerHTML = `<div class="grab"></div><h3>${title}<button type="button" id="shX" aria-label="닫기">×</button></h3>${html}`;
  sh.hidden = false; $('#sheetBg').hidden = false; document.body.style.overflow = 'hidden';
  $('#shX').onclick = closeSheet;
  bind && bind(sh);
}
function closeSheet() { $('#sheet').hidden = true; $('#sheetBg').hidden = true; document.body.style.overflow = ''; }
$('#sheetBg').onclick = closeSheet;

let toastT;
function toast(msg, undo) {
  const t = $('#toast');
  t.innerHTML = `<span>${esc(msg)}</span>${undo ? '<button type="button">되돌리기</button>' : ''}`;
  t.hidden = false;
  if (undo) t.querySelector('button').onclick = () => { t.hidden = true; undo(); };
  clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, undo ? 5000 : 2200);
}

// ---------- 공유 동기화 (Supabase RPC) ----------
async function rpc(fn, body, c = cfg) {
  const r = await fetch(`${c.url}/rest/v1/rpc/${fn}`, {
    method: 'POST', headers: { apikey: c.key, Authorization: `Bearer ${c.key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`${r.status} ${await r.text()}`);
  return r.json();
}

let syncing = false, again = false;
async function sync(manual) {
  if (!cfg.url) return;
  if (syncing) { again = true; return; }
  syncing = true;
  const before = events.length;
  try {
    if (queue.length) {
      const batch = queue.slice(0, 200);
      await rpc('cake_add', { p_store: cfg.store, p_events: batch });
      const sent = new Set(batch.map(e => e.id)); queue = queue.filter(e => !sent.has(e.id)); save(LS.queue, queue);
    }
    let seq = load(LS.seq, 0), got;
    do {
      got = await rpc('cake_get', { p_store: cfg.store, p_since: seq });
      if (got.length) {
        const have = new Set(events.map(e => e.id));
        for (const row of got) { if (!have.has(row.id)) events.push({ id: row.id, type: row.type, data: row.data, who: row.who, ts: Number(row.ts) }); seq = Math.max(seq, Number(row.seq)); }
        save(LS.events, events); save(LS.seq, seq);
      }
    } while (got.length >= 1000);
    syncState = 'on';
    if (manual) toast('동기화 완료');
  } catch (e) {
    console.warn('sync', e); syncState = 'err';
    if (manual) toast('동기화 실패: 인터넷 연결 확인');
  } finally {
    syncing = false;
    const typing = document.activeElement && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    if (events.length !== before && $('#sheet').hidden && !typing) render(); else renderSync();
    if (again || queue.length) { again = false; if (queue.length && syncState !== 'err') setTimeout(sync, 300); else if (again) sync(); }
  }
}

async function connect(c) {
  try { await rpc('cake_get', { p_store: c.store, p_since: 0 }, c); }
  catch (e) { toast('연결 실패: URL·키·SQL 설정을 확인해 주세요'); console.warn(e); return false; }
  cfg = c; save(LS.cfg, cfg); save(LS.seq, 0);
  queue = [...events]; save(LS.queue, queue); // 이 폰에 있던 기록도 올린다(중복은 서버가 무시)
  toast('매장 데이터에 연결했습니다'); await sync(); render();
  return true;
}

// 초대 링크로 열린 경우
(async function handleJoin() {
  const m = location.hash.match(/#join=(.+)/); if (!m) return;
  history.replaceState(null, '', location.pathname);
  try {
    const j = JSON.parse(decodeURIComponent(escape(atob(m[1]))));
    if (cfg.url && cfg.store === j.s) return toast('이미 연결된 매장입니다');
    if (confirm(`매장 공유 데이터(${j.s})에 연결할까요?`)) { await connect({ url: j.u, key: j.k, store: j.s }); if (!who) { ui.tab = 'set'; render(); toast('내 이름을 먼저 저장해 주세요'); } }
  } catch { toast('초대 링크가 올바르지 않습니다'); }
})();

// ---------- 시작 ----------
document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => { ui.tab = b.dataset.tab; closeSheet(); render(); window.scrollTo(0, 0); });
$('#syncBadge').onclick = () => { if (cfg.url) sync(true); else { ui.tab = 'set'; render(); } };
render();
if (!who) setTimeout(askName, 300);
function askName() {
  openSheet('처음 오셨네요', `<p class="muted small">지금 쓰는 사람 이름을 넣어 주세요. 작업 기록에 남습니다.</p>
    <div class="field"><input id="nm" placeholder="예: 사장님, 현호"></div><button class="btn pri wide" id="nmSave">시작하기</button>`, root => {
    root.querySelector('#nmSave').onclick = () => { const n = root.querySelector('#nm').value.trim(); if (!n) return toast('이름을 넣어 주세요'); who = n; save(LS.who, who); closeSheet(); render(); };
  });
}
sync();
setInterval(() => { if (document.visibilityState === 'visible') sync(); }, 15000);
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { sync(); render(); } });
window.addEventListener('online', () => sync());
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
