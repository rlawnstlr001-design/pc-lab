// 3장(12/1~) 새 앱: 인터넷(검색 기록) · 음성 녹음 · SNS — phone.js가 부른다. 항목 형식은 cases/SPEC.md '3장 앱'
// 사진 「정보」 패널(찍은 날짜·기기·장소)도 여기 있다 — 사진 앱·SNS 사진 크게 보기에서 같이 쓴다.
import { esc, bar, photo, avatar, fmtDay, fmtTime, fmtShortDay, fmtClock, sameDay } from './ui.js?v=202612010829';

export const APP_META3 = {
  browser: { name: '인터넷', icon: '◎', bg: '#4b5563', path: 'w' },
  recorder: { name: '음성 녹음', icon: '◉', bg: '#7d8a1f', path: 'v' },
  sns: { name: 'SNS', icon: '♡', bg: 'linear-gradient(135deg,#f08a3c,#d6336c)', path: 's' },
};

const pinMark = (s, id) => (s.saved.includes(id) ? ' saved' : '');
const pinBtn = (s, id) => `<button data-pin="${esc(id)}" style="font-size:14px">${s.saved.includes(id) ? '📌 저장됨' : '📌 저장'}</button>`;
const mmss = (sec) => `${Math.floor((sec || 0) / 60)}:${String((sec || 0) % 60).padStart(2, '0')}`;
const host = (url) => { try { return new URL(url).hostname; } catch { return url || ''; } };
const stamp = (at) => `${fmtShortDay(at)} ${fmtClock(at)}`;
// 날짜가 바뀔 때만 날짜 줄을 넣는다(전화·은행 화면과 같은 모양)
const dayLine = (prev, it) => (!prev || !sameDay(prev.at, it.at) ? `<div class="small muted" style="padding:10px 16px 4px">${fmtDay(it.at)}</div>` : '');

// ── SNS 이름표 ─────────────────────────────────
// from·to는 사람 id 또는 @ 없는 아이디 글자. 비어 있거나 폰 주인(사람 id·내 아이디)이면 내 계정
const ownHandle = (c) => c.sns?.handle || '';
const isMine = (c, x) => !x || x === c.owner || x === ownHandle(c);
function snsName(c, x) {
  if (isMine(c, x)) return `@${ownHandle(c)}`;
  const p = c.person.get(x);
  return p ? (p.short || p.name) : `@${x}`;
}
const snsKind = { post: '새 게시물', story: '스토리', comment: '댓글', dm: '메시지' };
const snsWhat = (it) => (it.text || (it.img ? '사진' : ''));

// ── 잠금 화면 알림 한 줄 · 수사 노트 한 줄 ─────────────
export function notiText(c, it) {
  if (it.app === 'browser') return it.kind === 'search' ? ['검색', it.query] : ['방문한 페이지', it.title];
  if (it.app === 'recorder') return ['녹음', `${it.title} (${mmss(it.dur)})`];
  if (it.app === 'sns') return [snsName(c, it.from), `${snsKind[it.kind] || ''} · ${snsWhat(it)}`];
  return null;
}
export function pinLine(c, it) {
  if (it.app === 'browser') return it.kind === 'search' ? `<b>검색</b> · 🔍 ${esc(it.query)}` : `<b>방문</b> · ${esc(it.title)} (${esc(host(it.url))})`;
  if (it.app === 'recorder') return `<b>녹음</b> · ${esc(it.title)} (${mmss(it.dur)})${it.edited ? ' · 편집됨' : ''}`;
  if (it.app === 'sns') {
    const to = it.kind === 'dm' ? ` → ${esc(isMine(c, it.from) ? snsName(c, it.to) : snsName(c, null))}` : '';
    return `<b>SNS ${snsKind[it.kind] || ''}</b> · ${esc(snsName(c, it.from))}${to}: ${esc(snsWhat(it))}${it.edited_at ? ' (수정됨)' : ''}`;
  }
  return null;
}

// ── 사진 「정보」 패널 — 누르면 펼쳐지는 찍은 날짜·기기·장소 ─────────
export function photoInfo(it) {
  const f = it.info;
  if (!f) return '';
  return `<details class="pinfo"><summary>정보</summary>
    <div><span>찍은 날짜·시각</span>${f.taken_at ? `${fmtDay(f.taken_at)} ${fmtTime(f.taken_at)}` : '정보 없음'}</div>
    <div><span>기기</span>${esc(f.device || '정보 없음')}</div>
    <div><span>장소</span>${esc(f.place || '정보 없음')}</div></details>`;
}
// SNS 사진을 크게 볼 때: 돌아갈 곳과 아래 정보 줄
export const snsBack = (lv, it) => (it.kind === 'story' ? `#/lv/${lv}/s/story` : it.kind === 'dm' ? `#/lv/${lv}/s/dm/${it.to}` : `#/lv/${lv}/s`);
export const snsPhotoRows = (c, it) => `<div><span>올린 곳</span>SNS · ${esc(snsName(c, it.from))}</div><div><span>올린 때</span>${fmtDay(it.at)} ${fmtTime(it.at)}</div>${it.place_tag ? `<div><span>위치 태그</span>${esc(it.place_tag)}</div>` : ''}`;

// ── 인터넷(검색 기록) ───────────────────────────
export function browser(c, s, lv, id, h) {
  if (id) return webPage(c, s, lv, id, h);
  const items = c.items.filter((it) => it.app === 'browser' && h.canSee(c, s, it)).sort((a, b) => b.at.localeCompare(a.at));
  h.markOpened(c.slug, items.map((i) => i.id));
  let prev = null;
  const rows = items.map((it) => {
    const day = dayLine(prev, it);
    prev = it;
    if (it.kind === 'search') {
      return `${day}<button class="web-row${pinMark(s, it.id)}" data-pin="${esc(it.id)}"><span class="ic">🔍</span><div class="mid"><b>${esc(it.query)}</b></div><time>${fmtClock(it.at)}</time></button>`;
    }
    return `${day}<button class="web-row${pinMark(s, it.id)}" data-go="#/lv/${lv}/w/${esc(it.id)}"><span class="ic">◎</span><div class="mid"><b>${esc(it.title)}</b><span>${esc(host(it.url))}</span></div><time>${fmtClock(it.at)}</time></button>`;
  }).join('');
  return bar('방문 기록', `#/lv/${lv}/phone`) + `<div class="scroll">${rows || '<p class="pad muted">기록이 없어요.</p>'}</div><p class="small muted" style="text-align:center;margin:6px">검색어를 누르면 저장, 페이지를 누르면 자세히 보여요</p>`;
}
function webPage(c, s, lv, id, h) {
  const it = c.byId.get(id);
  if (!it || it.app !== 'browser' || !h.canSee(c, s, it)) return bar('인터넷', `#/lv/${lv}/w`) + '<p class="pad muted">볼 수 없는 기록이에요.</p>';
  h.markOpened(c.slug, [id]);
  return bar('', `#/lv/${lv}/w`, pinBtn(s, id)) + `<div class="scroll"><div class="mail-head"><h3>${esc(it.title || host(it.url))}</h3>
    <div><span>주소</span>${esc(it.url || '')}</div><div><span>방문한 때</span>${fmtDay(it.at)} ${fmtTime(it.at)}</div></div>
    ${it.snippet ? `<div class="note-body" style="font-size:15px">${esc(it.snippet)}</div>` : ''}</div>`;
}

// ── 음성 녹음 ───────────────────────────────────
export function recorder(c, s, lv, id, h) {
  if (id) return recording(c, s, lv, id, h);
  // 안쪽 잠금이 걸린 녹음도 목록엔 '잠긴 녹음'으로 보이고, 누르면 비밀번호 화면(메모와 같은 방식)
  const items = c.items.filter((it) => it.app === 'recorder').sort((a, b) => b.at.localeCompare(a.at));
  const rows = items.map((it) => (h.canSee(c, s, it)
    ? `<button class="rec-row${pinMark(s, it.id)}" data-go="#/lv/${lv}/v/${esc(it.id)}"><span class="ic">●</span><div class="mid"><b>${esc(it.title)}</b><span>${fmtDay(it.at)} ${fmtTime(it.at)}${it.edited ? ' · 편집됨' : ''}</span></div><span class="len">${mmss(it.dur)}</span></button>`
    : `<button class="rec-row" data-go="#/lv/${lv}/v/${esc(it.id)}"><span class="ic">🔒</span><div class="mid"><b>잠긴 녹음</b><span>${fmtDay(it.at)}</span></div></button>`)).join('');
  return bar('음성 녹음', `#/lv/${lv}/phone`) + `<div class="scroll">${rows || '<p class="pad muted">녹음이 없어요.</p>'}</div>`;
}
function recording(c, s, lv, id, h) {
  const it = c.byId.get(id);
  if (it?.app === 'recorder' && it.locked_by && !s.unlocked.includes(it.locked_by)) return h.codeSheet(c, lv, it.locked_by, `#/lv/${lv}/v/${id}`, `#/lv/${lv}/v`);
  if (!it || it.app !== 'recorder' || !h.canSee(c, s, it)) return bar('음성 녹음', `#/lv/${lv}/v`) + '<p class="pad muted">볼 수 없는 녹음이에요.</p>';
  h.markOpened(c.slug, [id]);
  // 소리는 없다 — 길이만 보여 주는 재생 막대
  const player = `<div class="rec-player" aria-label="녹음 길이 ${mmss(it.dur)}"><span class="play">▶</span><span class="track"><i></i></span><span class="small">0:00 / ${mmss(it.dur)}</span></div>`;
  const lines = (it.transcript || []).map((l) => l.who
    ? `<div class="rec-line"><time>${esc(l.t)}</time><div><b>${esc(c.person.get(l.who)?.short || c.person.get(l.who)?.name || '')}</b> ${esc(l.text)}</div></div>`
    : `<div class="rec-line sound"><time>${esc(l.t)}</time><div>${esc(l.text)}</div></div>`).join('');
  return bar(it.title, `#/lv/${lv}/v`, pinBtn(s, id)) + `<div class="scroll">${player}
    <p class="small muted" style="margin:0 16px 6px">${fmtDay(it.at)} ${fmtTime(it.at)}${it.edited ? ' · 편집됨' : ''}</p>
    <div class="rec-text">${lines || '<p class="muted">받아 적은 글이 없어요.</p>'}</div></div>`;
}

// ── SNS ────────────────────────────────────────
// #/lv/N/s 게시물 · s/story 스토리 · s/dm DM 목록 · s/dm/<상대> DM 대화
export function sns(c, s, lv, arg, h) {
  const all = c.items.filter((it) => it.app === 'sns' && h.canSee(c, s, it));
  const [tab, partner] = (arg || '').split('/');
  const cur = tab === 'story' || tab === 'dm' ? tab : 'post';
  if (cur === 'dm' && partner) return dmThread(c, s, lv, partner, all, h);
  const tabs = `<div class="tabs">${[['post', '게시물', ''], ['story', '스토리', '/story'], ['dm', 'DM', '/dm']].map(([k, label, p]) =>
    `<button class="${k === cur ? 'on' : ''}" data-go="#/lv/${lv}/s${p}">${label}</button>`).join('')}</div>`;
  const body = cur === 'story' ? stories(c, s, lv, all, h) : cur === 'dm' ? dmList(c, lv, all) : posts(c, s, lv, all, h);
  return bar('SNS', `#/lv/${lv}/phone`) + tabs + `<div class="scroll">${body}</div>`;
}

function posts(c, s, lv, all, h) {
  const list = all.filter((i) => i.kind === 'post').sort((a, b) => b.at.localeCompare(a.at));
  const shown = new Set(list.map((p) => p.id));
  const cmts = all.filter((i) => i.kind === 'comment' && shown.has(i.on)).sort((a, b) => a.at.localeCompare(b.at));
  h.markOpened(c.slug, [...list, ...cmts].map((i) => i.id));
  const me = c.sns || {};
  const prof = `<div class="sns-prof">${avatar({ short: me.name || me.handle, color: '#d6336c' })}<div class="mid"><b>${esc(me.name || '')}</b><div class="small muted">@${esc(me.handle || '')}</div>${me.bio ? `<div class="small">${esc(me.bio)}</div>` : ''}</div></div>`;
  const card = (p) => {
    const cs = cmts.filter((x) => x.on === p.id).map((x) =>
      `<button class="sns-cmt${pinMark(s, x.id)}" data-pin="${esc(x.id)}"><b>${esc(snsName(c, x.from))}</b> ${esc(x.text || '')} <time>${stamp(x.at)}</time></button>`).join('');
    return `<article class="sns-post${pinMark(s, p.id)}">
      <div class="head"><div class="mid"><b>${esc(snsName(c, p.from))}</b>${p.place_tag ? `<span class="small muted">📍 ${esc(p.place_tag)}</span>` : ''}</div>${pinBtn(s, p.id)}</div>
      ${p.img ? `<button class="sns-img" data-go="#/lv/${lv}/p/${esc(p.id)}">${photo(p.img, p.alt || '사진', 'sns-photo', h.base(c))}</button>` : ''}
      ${p.text ? `<p class="txt">${esc(p.text)}</p>` : ''}
      <div class="small muted meta">${p.likes != null ? `♡ ${p.likes} · ` : ''}${fmtDay(p.at)} ${fmtTime(p.at)}${p.edited_at ? ` · 수정됨 (${stamp(p.edited_at)})` : ''}</div>
      ${cs ? `<div class="cmts">${cs}</div>` : ''}</article>`;
  };
  return prof + (list.map(card).join('') || '<p class="pad muted">게시물이 없어요.</p>');
}

function stories(c, s, lv, all, h) {
  const list = all.filter((i) => i.kind === 'story').sort((a, b) => b.at.localeCompare(a.at));
  h.markOpened(c.slug, list.map((i) => i.id));
  const rows = list.map((it) => `<div class="sns-story${pinMark(s, it.id)}">
    ${it.img ? `<button class="st-img" data-go="#/lv/${lv}/p/${esc(it.id)}">${photo(it.img, it.alt || '사진', 'thumb', h.base(c))}</button>` : '<span class="st-img none">글</span>'}
    <button class="mid" data-pin="${esc(it.id)}"><b>${esc(snsName(c, it.from))}</b><span>${esc(it.text || '')}</span><time>${fmtDay(it.at)} ${fmtTime(it.at)} 올림</time></button></div>`).join('');
  return (rows || '<p class="pad muted">스토리가 없어요.</p>') + '<p class="small muted" style="text-align:center;margin:6px">글을 누르면 저장, 사진을 누르면 크게 보여요</p>';
}

function dmList(c, lv, all) {
  const dms = all.filter((i) => i.kind === 'dm');
  const by = new Map();
  for (const m of dms) { if (!by.has(m.to)) by.set(m.to, []); by.get(m.to).push(m); }
  const rows = [...by.entries()].map(([to, ms]) => ({ to, last: ms.sort((a, b) => a.at.localeCompare(b.at))[ms.length - 1] }))
    .sort((a, b) => b.last.at.localeCompare(a.last.at));
  return `<div class="list">${rows.map(({ to, last }) => {
    const p = c.person.get(to);
    return `<button class="row" data-go="#/lv/${lv}/s/dm/${esc(to)}">${avatar(p || { short: to, color: '#8a8f99' })}<div class="mid"><b>${esc(snsName(c, to))}</b><span>${isMine(c, last.from) ? '나: ' : ''}${esc(snsWhat(last))}</span></div><time>${fmtShortDay(last.at)}</time></button>`;
  }).join('') || '<p class="pad muted">메시지가 없어요.</p>'}</div>`;
}

function dmThread(c, s, lv, partner, all, h) {
  const msgs = all.filter((i) => i.kind === 'dm' && i.to === partner).sort((a, b) => a.at.localeCompare(b.at));
  h.markOpened(c.slug, msgs.map((m) => m.id));
  let prev = null;
  const html = msgs.map((m) => {
    const day = !prev || !sameDay(prev.at, m.at) ? `<div class="day">${fmtDay(m.at)}</div>` : '';
    prev = m;
    const mine = isMine(c, m.from);
    const body = m.img ? `<button class="bubble" data-go="#/lv/${lv}/p/${esc(m.id)}" style="padding:4px">${photo(m.img, m.alt || '사진', 'inline-photo', h.base(c))}</button>`
      : `<button class="bubble" data-pin="${esc(m.id)}">${esc(m.text || '')}</button>`;
    return `${day}<div class="msg${mine ? ' me' : ''}${pinMark(s, m.id)}">${body}<time>${fmtTime(m.at)}${m.edited_at ? ' · 수정됨' : ''}</time></div>`;
  }).join('');
  return bar(snsName(c, partner), `#/lv/${lv}/s/dm`) + `<div class="scroll" id="chat"><div class="chat">${html || '<p class="muted">메시지가 없어요.</p>'}</div></div><p class="small muted" style="text-align:center;margin:6px">말풍선을 누르면 수사 노트에 저장돼요</p>`;
}
