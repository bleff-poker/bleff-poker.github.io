import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Door, Chat, Help, UserPlus, Smile, Minus, Plus, ArrowUp, ChevronUp, Timer as Clock } from './icons.jsx';
import { useS, S, set, run, fmt, toast, LOCAL } from './store.js';
import { Ava, duelOf, Count, Flip, Num, tableOf, REACT, Emo, myReacts, MOOD, warmFaces, RuleTile, Say, Slide, Suit, open, turned as isTurned } from './ui.jsx';
import { buzz } from './hap.js';
import { beep } from './sound.js';
import { calm, dealTime, fit, play, snap, tossMine } from './fx.js';

const LAST = { fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All-in', swap1: 'сменил 1', swap2: 'сменил 2', keep: 'оставил' };
const Bet = ({ n, ...p }) => <span class="bet" {...p}>{fmt(n)}</span>;
// Лицо отвечает на игру: смайлик важнее, потом исход раздачи, потом последняя ставка
const moodOf = (s, v, b) => { if (b && MOOD[b.text] !== undefined) return MOOD[b.text]; if (s.win) return 1; if (!s.inHand) return s.stack ? 0 : 2; if (s.folded) return 0; if (v.phase === 'show') return v.result?.kind === 'show' && v.result.winners.length ? 2 : 0; return s.allin || s.last === 'raise' || s.last === 'bet' || s.last === 'allin' ? 3 : 0; };
const TONE = { fold: 'mutd', raise: 'hot', bet: 'hot', allin: 'hot' };

// у соседей хватает названия комбинации: «Две пары: тузы и шестёрки» → «Две пары»
const short = (t) => [...new Set(t.split(' · ').map((x) => x.replace(/:.*| до .*/, '')))].join(' · ');
const useTimer = (v, on) => { const key = on ? `${v.hand}|${v.turn}|${v.phase}|${v.pot}|${v.turnMs}` : ''; return [key, useMemo(() => on && { animationDuration: `${v.turnMs}ms`, animationDelay: `${v.left - v.turnMs}ms` }, [key])]; };

// Фишка дилера. Кто ставит блайнды, не подписываем: видно по фишкам
const Pos = ({ v, i }) => v.phase !== 'idle' && v.button === i && <i class="dpos" title="Дилер">D</i>;

function Seat({ s, v, big, k }) {
  const turn = v.turn === s.i, b = S.me.prefs.emo !== false && (S.bubbles[s.id ?? ''] || Object.values(S.bubbles).find((x) => x.seat === s.i && s.bot)), [key, st] = useTimer(v, turn);
  const show = v.phase === 'show', idle = s.offline ? 'нет связи' : s.away ? 'отошёл' : !s.inHand ? (s.stack ? 'ждёт' : 'без фишек') : '';
  const tag = s.combo && !s.folded ? [short(s.combo), 'combo'] : idle ? [idle, 'mutd'] : s.allin ? ['All-in', 'hot'] : LAST[s.last] ? [LAST[s.last], TONE[s.last] || ''] : null;
  return <button type="button" data-i={s.i} class={`seat ${turn ? 'turn' : ''} ${s.folded || !s.inHand ? 'out' : ''} ${s.win ? 'won' : ''} ${s.folded && s.cards.every((c) => c < 0) ? 'gone' : ''} h${v.hole}`} style={{ '--k': Math.abs(k) }} onClick={() => open('player', { id: s.id, bot: s.bot })} aria-label={`${s.name}, ${fmt(s.stack)} фишек${tag ? ', ' + tag[0] : ''}`}>
    {st && <span class="spot" key={key} aria-hidden="true"><i style={st} /><i style={st} /></span>}
    <span class="head"><Ava cut ava={s.ava} bot={s.bot} s={big} mood={moodOf(s, v, b)} /><Pos v={v} i={s.i} />{b && <span class={`bub ${REACT[b.text] ? 'emo' : ''}`} key={b.ts}><Say t={b.text} /></span>}</span>
    <span class="minis">{s.cards.map((c, i) => <Flip key={`${v.hand}-${i}`} c={c} d={i * 110} k="xs" back={s.back} i={i} wild={v.rule?.wild} hit={s.win > 0 && (!s.best || s.best.includes(c))} dim={s.best && c >= 0 && !s.best.includes(c) && (s.win > 0 || !v.result?.winners.length)} />)}</span>
    <span class="who"><b class={s.plus ? 'gold' : ''}>{s.name}</b><span class="stk">{s.win ? <Num v={s.win} sign /> : <Count v={s.stack} />}</span></span>
    <span class="under">{s.bet > 0 && !show ? <Bet n={s.bet} /> : tag && <span class={`tag ${tag[1]}`}>{tag[0]}</span>}</span>
  </button>;
}

// Монетка падает на тёрне и решает, какая рука заберёт банк
const Toss = ({ v }) => <div class={`toss ${v.rule.coin}`} key={`${v.hand}t`} aria-live="assertive"><img src="./img/coin-big.webp" alt="" draggable={false} /><b>{v.rule.coin === 'low' ? 'Слабая рука' : 'Сильная рука'}</b></div>;
// Две карты дилера лежат рядом с банком. Вторая открыта только на вскрытии
const House = ({ v }) => <span class={`house ${v.result?.dealer?.won ? 'win' : ''}`}><small>Дилер</small><span>{v.dealer.map((c, i) => <Flip key={`${v.hand}-${i}`} c={c} i={i} k="sm" back="plain" />)}</span></span>;
function Board({ v }) {
  const best = v.phase === 'show' && v.result?.kind === 'show' ? new Set(v.seats.flatMap((s) => (s?.win && s.best) || [])) : null;
  if (v.boards[0].length === 0 && v.rule && v.phase !== 'show') return <div class="rule-big" key={v.hand}><RuleTile id={v.rule.id} s={64} /><h2>{v.rule.name}{v.rule.trump !== undefined && <Suit s={v.rule.trump} size={22} />}</h2><p>{v.rule.text}</p></div>;
  return <div class={`boards n${v.boards.length} m${v.slots} ${v.rule?.tossing ? 'dimmed' : ''}`}>{v.boards.map((b, bi) => <div class="board" key={bi}>{Array.from({ length: v.slots }, (_, i) => <Flip key={`${v.hand}-${i}`} c={b[i] ?? -1} k="md" back={v.seats[v.you]?.back} i={i} d={i < 3 ? i * 130 : 0} wild={v.rule?.wild} dim={best && b[i] >= 0 && !best.has(b[i])} hit={best?.has(b[i])} />)}</div>)}{v.rule?.tossing && <Toss v={v} />}</div>;
}

// Итог раздачи занимает место кнопок, общие карты и банк никуда не прыгают
function Won({ v }) {
    const w = v.result.winners, me = w.find((x) => x.i === v.you), foldWin = v.result.kind === 'fold';
    return <div class="res" aria-live="polite"><span class="potrow"><span class="winrow">{w.slice(0, 3).map((x) => { const p = v.seats[x.i]; return p && <Ava cut key={x.i} ava={p.ava} bot={p.bot} s={60} mood={1} />; })}</span><span class="pt"><strong class={me ? 'ours' : ''}>{me ? `+${fmt(me.amount)}` : w.length > 2 ? `${w[0].name} и ещё ${w.length - 1}` : w.map((x) => x.name).join(' и ')}</strong><small>{v.result.dealer?.won ? 'Дилер сильнее, банк поровну' : foldWin ? (me ? 'Все сбросили карты' : `Забирает ${fmt(w[0].amount)}`) : me?.combo || w[0].combo}</small></span></span></div>;
}
function Pot({ v }) {
  if (v.phase === 'idle') return <div class="pot" key="idle">{v.tour?.duel ? <><small>Дуэль</small><strong class="dgo">{duelOf(v.tour.duel).name}</strong></> : <small>{v.tour ? 'Турнир начинается' : 'Ждём игроков'}</small>}{v.code && !LOCAL && <button type="button" class="btn sm" onClick={() => open('invite')}><UserPlus size={20} />Позвать</button>}</div>;
  return <div class="pot" key="pot"><span class="sumrow"><small>{v.rule?.coin && !v.rule.tossing ? `Банк для ${v.rule.coin === 'low' ? 'слабой' : 'сильной'} руки` : 'Банк'}</small><strong><Count v={v.pot} /></strong></span>{v.dealer && v.boards[0].length > 0 && <House v={v} />}</div>;
}
// До флопа правило крупно посреди стола, потом улетает в шапку и не занимает место у карт
function RuleTop({ v }) {
  const el = useRef(), r = v.rule;
  useLayoutEffect(() => {
    const mid = document.querySelector('.tbl .mid'); if (!mid || v.phase === 'show' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const a = el.current.getBoundingClientRect(), m = mid.getBoundingClientRect(), k = el.current.offsetWidth ? a.width / el.current.offsetWidth || 1 : 1;
    el.current.animate([{ translate: `${(m.left + m.width / 2 - a.left - a.width / 2) / k}px ${(m.top + m.height / 2 - a.top - a.height / 2) / k}px`, scale: 1.7 }, { translate: '0 0', scale: 1 }], { duration: 700, easing: 'cubic-bezier(.45, 0, .2, 1)' });
  }, []);
  return <button type="button" class="rtop" ref={el} onClick={() => open('help')} aria-label={`Правило раздачи: ${r.name}. ${r.text}`}><RuleTile id={r.id} s={34} /><span><b>{r.name}{r.trump !== undefined && <Suit s={r.trump} size={14} />}</b><small>{fmt(v.sb)}/{fmt(v.bb)}</small></span></button>;
}

// Сколько осталось думать: полоса прямо над кнопками, в конце желтеет
function TurnBar({ v, k, st, sure }) {
  const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 250); return () => clearInterval(i); }, []);
  const n = Math.max(0, Math.ceil((v.left - (performance.now() - v.at)) / 1000));
  return <div class={`tline ${n <= 5 ? 'hurry' : ''}`} role="timer" aria-label={`Осталось секунд: ${n}`}><span>{sure ? 'Точно?' : 'Ваш ход'}</span><span class="tr"><i key={k} style={st} /></span><b>{n}</b></div>;
}
const canFold = (v, me) => v.legal && me.inHand && !me.folded && !me.allin && v.phase !== 'show' && v.phase !== 'swap' && v.phase !== 'idle';
const fold = (v) => run('act', { a: 'fold', hand: v.hand });
// Карты едут за пальцем только вверх, вбок не сдвигаются. Смахнули вверх, значит Fold
const NEED = 70;
// Чем выше подняты карты, тем они прозрачнее: видно, что ещё немного, и они уйдут
const fade = (up) => (1 - 0.32 * Math.min(1, Math.max(0, (up - 24) / NEED))).toFixed(3);
function Hand2({ v, me, peek, children }) {
  const el = useRef(), tag = useRef(), p = useRef(null), tap = useRef(null), ok = S.me.prefs.swipe !== false && canFold(v, me);
  // Раздача, в которую сели уже без карт, или Fold по времени
  useLayoutEffect(() => { const h = el.current; if (h.dataset.gone && h.dataset.gone !== String(v.hand)) delete h.dataset.gone; if (me.folded && me.inHand) tossMine(v, '', h.dataset.was !== String(v.hand)); else h.dataset.was = v.hand; }, [v.hand, me.folded, me.inHand]);
  const say = (up) => { const k = up > NEED ? 'go' : up > 14 ? 'near' : ''; if (tag.current.dataset.k !== k) { if (k === 'near' && !tag.current.dataset.k) beep('lift'); tag.current.dataset.k = k; tag.current.textContent = k === 'go' ? 'Отпустите: Fold' : 'Fold'; if (k === 'go') buzz(12); } };
  const at = (e) => { const q = p.current, a = (e.clientX - q.x) / q.z, b = (e.clientY - q.y) / q.z; return isTurned() ? [b, a] : [a, -b]; };
  const down = (e) => { peek?.(true); tap.current = e.button || v.swap ? null : [e.clientX, e.clientY, e.timeStamp]; if (!ok || e.button || v.swap || el.current.dataset.gone) return; const r = el.current.getBoundingClientRect(); p.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, z: isTurned() ? 1 : r.width / el.current.offsetWidth || 1 }; el.current.getAnimations().forEach((x) => x.cancel()); el.current.setPointerCapture(e.pointerId); };
  const move = (e) => { if (!p.current) return; let [, up] = at(e); up = up < 0 ? up * 0.12 : up > 170 ? 170 + (up - 170) * 0.3 : up; el.current.style.transform = `translateY(${-up}px)`; el.current.style.opacity = fade(up); say(up); };
  const end = (e) => {
    // Короткое касание без движения открывает комбинации, удержание и смахивание работают как раньше
    peek?.(false); const q = tap.current; tap.current = q && e.type === 'pointerup' && e.timeStamp - q[2] < 300 && Math.hypot(e.clientX - q[0], e.clientY - q[1]) < 9;
    if (!p.current) return; const h = el.current, [dx, up] = at(e), quick = up > 34 && up > Math.abs(dx) && up / Math.max(1, e.timeStamp - p.current.t) > 0.55, from = h.style.transform, dim = +h.style.opacity || 1; p.current = null; say(0);
    if (e.type === 'pointerup' && (up > NEED || quick) && canFold(v, me)) { tossMine(v, from, false, dim); return fold(v); }
    h.style.transform = h.style.opacity = ''; if (up > 14) beep('lay'); if (from && !calm.matches) h.animate([{ transform: from, opacity: dim }, { transform: 'none', opacity: 1 }], { duration: 340, easing: 'cubic-bezier(.22, .8, .3, 1)' });
  };
  // Открываем по click, а не по отпусканию: иначе тот же click попал бы в затемнение и сразу закрыл лист
  const click = () => { if (tap.current === true) open('help', { mode: 'mine' }); tap.current = null; };
  return <><div ref={el} onClick={click} class={`hand ${ok ? 'can' : ''}`} onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>{children}</div><span class="pulltag" ref={tag} data-k="" aria-hidden="true">Fold</span></>;
}
// В игре с ботами видно, сколько шансов у руки и сколько нужно, чтобы уравнивать было выгодно
const Odds = ({ win, need }) => <p class={`odds ${win >= need ? 'ok' : 'no'}`}><span>Ваш шанс <b>{win}%</b></span><i aria-hidden="true"><u style={{ width: `${win}%` }} />{need > 0 && <s style={{ left: `${need}%` }} />}</i><span>{need > 0 ? <>нужно <b>{need}%</b></> : 'ход бесплатный'}</span></p>;
function Actions({ v, me, time }) {
  const L = v.legal, [raise, setRaise] = useState(false), [to, setTo] = useState(0), [busy, setBusy] = useState(false), [sure, setSure] = useState(''), born = useRef(0);
  const turnKey = `${v.hand}|${v.phase}|${v.pot}|${v.turn}`;
  useEffect(() => { setBusy(false); setRaise(false); setSure(''); born.current = performance.now(); if (L) setTo(L.minTo); }, [turnKey]);
  const act = (a, t) => { if (a === 'fold') tossMine(v); setBusy(true); setRaise(false); setSure(''); run('act', { a, to: t, hand: v.hand }, null); setTimeout(() => setBusy(false), 1200); };
  // Кнопки появились только что: случайное нажатие не засчитываем. All-in просим подтвердить
  const tap = (a, t, big) => { if (performance.now() - born.current < 450) return; if (big && sure !== a && S.me.prefs.sure !== false) { setSure(a); born.current = performance.now() - 150; buzz(18); return; } act(a, t); };
  useEffect(() => { if (!sure) return; const el = document.querySelector('.tbl'), i = setTimeout(() => setSure(''), 5000); el.dataset.sure = ''; return () => { clearTimeout(i); delete el.dataset.sure; }; }, [sure]);
  const potTo = (k) => L && Math.max(L.minTo, Math.min(L.maxTo, Math.round((v.seats.reduce((m, s) => Math.max(m, s?.bet || 0), 0) + (v.pot + L.toCall) * k) / v.sb) * v.sb));
  const put = (x) => { setSure(''); setTo(x); }, bump = (d) => { setSure(''); setTo((x) => { const n = x + d * v.bb; return n + v.sb > L.maxTo ? L.maxTo : Math.max(L.minTo, n); }); };
  const all = L && to >= L.maxTo, callAll = L && L.toCall >= me.stack;
  useEffect(() => {
    if (!L) return;
    const k = (e) => { if (e.repeat || S.sheet || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if (e.code === 'KeyF') tap('fold'); if (e.code === 'KeyC') tap(L.toCall ? 'call' : 'check', 0, callAll); if (e.code === 'KeyR' && L.canRaise) { if (raise) tap('raise', to, all); else setRaise(true); } if (e.code === 'Escape') setRaise(false); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  useLayoutEffect(() => {
    const on = raise && !!L; fit(on); if (!on) return;
    // Экран повернули при открытой ставке: место под картами считаем заново
    let i; const again = () => { clearTimeout(i); i = setTimeout(() => { fit(false); setTimeout(() => fit(true), 340); }, 120); };
    addEventListener('resize', again); return () => { clearTimeout(i); removeEventListener('resize', again); };
  }, [raise, turnKey]);
  if (!me) return null;
  if (!me.stack && !me.inHand || (!me.stack && v.phase === 'show' && !v.tour)) return <div class="acts two"><button type="button" class="abtn" onClick={() => run('leave')}><b>Встать</b></button><button type="button" class="abtn main" onClick={() => run('rebuy')}><b>Докупить</b><small>{fmt(v.buy)}</small></button></div>;
  if (me.away) return <div class="acts one"><button type="button" class="abtn main" onClick={() => run('back')}><b>Вернуться в игру</b></button></div>;
  if (v.phase === 'swap') return v.swap ? <SwapActs v={v} time={time} /> : <div class="acts idle"><p>Остальные меняют карты</p></div>;
  if (!L) {
    const who = v.seats[v.turn];
    if (v.phase === 'show' && v.result?.winners.length) return <div class="acts idle"><Won v={v} /></div>;
    return <div class="acts idle"><p>{v.phase === 'idle' || v.phase === 'show' ? (v.phase === 'show' && !me.inHand ? 'Вы в следующей раздаче' : '') : me.allin && !me.folded ? 'Вы пошли All-in' : !me.inHand ? 'Вы в следующей раздаче' : me.folded ? 'Вы сбросили карты' : who ? `Ходит ${who.name}` : ''}</p></div>;
  }
  const word = v.seats.some((s) => s?.bet > 0) ? 'Raise' : 'Bet', only = L.minTo >= L.maxTo;
  const opts = L.canRaise && [['Мин.', L.minTo], ['½ банка', potTo(0.5)], ['Банк', potTo(1)], ['All-in', L.maxTo]];
  const picker = L.canRaise && !only && <div class="raise">
    <button type="button" class="ic" aria-label="Меньше" disabled={to <= L.minTo} onClick={() => bump(-1)}><Minus size={22} /></button>
    <Slide label="Размер ставки" text={fmt(to)} pos={(to - L.minTo) / (L.maxTo - L.minTo || 1)} onPos={(f) => { const x = L.minTo + Math.round((f * (L.maxTo - L.minTo)) / v.sb) * v.sb; put(f > 0.995 || x > L.maxTo ? L.maxTo : x); }} onStep={bump} />
    <button type="button" class="ic" aria-label="Больше" disabled={all} onClick={() => bump(1)}><Plus size={22} /></button>
    <div class="presets">{opts.map(([t, n], i) => <button type="button" key={t} class={to === n && opts.findIndex((o) => o[1] === n) === i ? 'on' : ''} onClick={() => put(n)}><b>{t}</b><small>{fmt(n)}</small></button>)}</div>
  </div>;
  const lng = (n) => (n >= 1e5 ? 'lng' : ''), sum = only ? L.maxTo : to;
  const doRaise = <button type="button" class={`abtn up ${lng(sum)}`} disabled={busy} onClick={() => tap('raise', sum, all || only)}><b>{all || only ? 'All-in' : word}</b><span><Count v={sum} /></span></button>;
  // All-in: ряд превращается в одну кнопку, сумма набегает, полоска показывает, сколько ждём ответа
  const ask = sure && <div class="btns ask" key="ask"><button type="button" class="abtn" onClick={() => setSure('')}><b>Отмена</b></button><button type="button" class="abtn allin" disabled={busy} onClick={() => tap(sure, sure === 'raise' ? L.maxTo : 0, true)}><i class="drain" /><b>All-in</b><span><Count v={sure === 'raise' ? L.maxTo : Math.min(L.toCall, me.stack)} from={0} /></span></button></div>;
  return <div class={`acts turn ${raise ? 'raising' : ''}`}>
    {raise ? picker : v.odds && <Odds {...v.odds} />}
    {time && <TurnBar {...time} sure={!!sure} />}
    {ask || <div class="btns" key="btns">{raise ? <><button type="button" class="abtn" onClick={() => setRaise(false)}><b>Назад</b></button>{doRaise}</> : <>
      <button type="button" class="abtn fold" disabled={busy} onClick={() => tap('fold')}><b>Fold</b></button>
      <button type="button" class={`abtn main ${lng(L.toCall)}`} disabled={busy} onClick={() => tap(L.toCall ? 'call' : 'check', 0, callAll)}><b>{!L.toCall ? 'Check' : callAll ? 'All-in' : 'Call'}</b>{L.toCall > 0 && <span>{fmt(Math.min(L.toCall, me.stack))}</span>}</button>
      {L.canRaise && (only ? doRaise : <span class="bsplit"><button type="button" class={`abtn up ${lng(L.minTo)}`} disabled={busy} onClick={() => tap('raise', L.minTo)}><b>{word}</b><span>{fmt(L.minTo)}</span></button>
        <button type="button" class="abtn own" aria-label="Своя ставка" disabled={busy} onClick={() => { if (performance.now() - born.current > 450) setRaise(true); }}><ChevronUp size={22} /></button></span>)}
    </>}</div>}
  </div>;
}
function SwapActs({ v, time }) {
  const n = S.picked?.length || 0, send = (idx) => { set({ picked: [] }); run('swap', { idx }); };
  return <div class="acts turn">{time && <TurnBar {...time} />}<div class="btns"><button type="button" class="abtn" onClick={() => send([])}><b>Оставить</b></button><button type="button" class="abtn main" disabled={!n} onClick={() => send(S.picked)}><b>{n ? `Поменять ${n > 1 ? 'обе' : 'одну'}` : 'Выберите карты'}</b></button></div></div>;
}

export function Reacts({ onPick, edit }) { const s = useS(); return <div class="reacts">{myReacts(s.me).map((k) => <button type="button" key={k} aria-label={REACT[k][1]} onClick={() => { run('chat', { text: k }); onPick?.(); }}><Emo k={k} /></button>)}{edit && <button type="button" class="redit" onClick={() => { open('emotes'); onPick?.(); }}>Изменить</button>}</div>; }
export function Phrases() { return <div class="phrases">{['Хорошая игра', 'Блефуешь?', 'Не верю', 'Повезло', 'Думай быстрее', 'Спасибо'].map((t) => <button type="button" onClick={() => run('chat', { text: t })}>{t}</button>)}</div>; }
export function ChatBox({ log }) {
  const s = useS(), [text, setText] = useState('');
  return <div class="chatbox">
    {log && <div class="log" aria-label="Ход раздачи">{(s.table?.log || []).slice().reverse().map((l, i, a) => <p key={a.length - i} class={l.kind}>{l.text}</p>)}</div>}
    <div class="msgs">{s.chat.length ? s.chat.slice().reverse().map((m) => { const w = m.who, my = m.from === s.me.id; return <p key={m.ts + m.from} class={my ? 'my' : ''}>{!my && w && <Ava ava={w.ava} bot={w.bot} s={26} />}<span>{!my && <b>{m.name}</b>}<Say t={m.text} /></span></p>; }) : <div class="none"><Chat size={28} /><small>Пока тихо</small></div>}</div>
    <Reacts /><Phrases />
    <form class="compose" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run('chat', { text }, () => setText('')); }}><input aria-label="Сообщение за столом" placeholder="Сообщение" maxLength={140} value={text} onInput={(e) => setText(e.target.value)} /><button class="ic pri" type="submit" aria-label="Отправить" disabled={!text.trim()}><ArrowUp size={20} /></button></form>
  </div>;
}
export const copy = (code, what = 'Код') => { const ok = () => toast(`${what} «${code}»: скопировано`, 'good'); try { navigator.clipboard.writeText(code).then(ok, () => toast(`${what}: ${code}`)); } catch { toast(`${what}: ${code}`); } };

function useFly(root, v) {
  const was = useRef(null);
  useLayoutEffect(() => { if (was.current) play(root.current, was.current, v); was.current = snap(v); }, [v]);
}

export function TableScreen() {
  const s = useS(), v = s.table, me = v.you >= 0 ? v.seats[v.you] : null, picked = s.picked || [], [emo, setEmo] = useState(false);
  useEffect(() => { if (picked.length) set({ picked: [] }); }, [v.hand, v.swap]);
  useEffect(() => { if (!emo) return; const f = (e) => { if (!e.target.closest('.emo-w')) setEmo(false); }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f); }, [emo]);
  useEffect(() => { v.seats.forEach((x) => x && warmFaces(x.ava, x.bot, 'cut')); }, [v.seats.map((x) => x && `${x.bot || x.ava}`).join()]);
  const root = useRef(), dl = useRef({}); useFly(root, v);
  // Когда открывать свои карты, решаем один раз на раздачу: иначе переворот дёргается, если стол обновился на полпути
  if (dl.current.hand !== v.hand) { const wait = calm.matches ? 0 : dl.current.id === v.id ? dealTime(v).wait : 260; dl.current = { id: v.id, hand: v.hand, wait, ends: performance.now() + wait }; }
  const wait = dl.current.wait;
  const n = v.seats.length, others = Array.from({ length: n - 1 }, (_, k) => v.seats[(v.you + 1 + k) % n]).filter(Boolean), t = v.tour, few = others.length < 3, L = s.layout;
  const [, tick] = useState(0); useEffect(() => { if (!t) return; const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, [!!t]);
  const left = t && Math.max(0, Math.round((t.nextIn - (performance.now() - v.at)) / 1000)), mb = me && S.bubbles[me.id];
  const word = me?.combo || v.hint || '', quiet = s.me.prefs.hint === false || (!v.boards[0].length && word.startsWith('Старшая'));
  const myv = v.swap ? { ...v, turn: 99 } : v, [mykey, myst] = useTimer(myv, !!me && !!(v.swap || v.legal));
  // Карты закрыты, пока их не держишь: рядом с людьми никто не подсмотрит
  const [held, setHeld] = useState(false), lift = (x) => { if (x && !held) { dl.current.wait = Math.max(0, dl.current.ends - performance.now()); if (v.phase !== 'show' && v.phase !== 'idle') beep('lift'); } setHeld(x); }, shut = s.me.prefs.peek === true && !v.swap && v.phase !== 'show' && v.phase !== 'idle' && !held;
  useEffect(() => { if (!held) return; const f = () => setHeld(false); addEventListener('pointerup', f); addEventListener('pointercancel', f); return () => { removeEventListener('pointerup', f); removeEventListener('pointercancel', f); }; }, [held]);
  useEffect(() => {
    if (s.me.prefs.wake === false || !navigator.wakeLock) return; let l = null, off = false;
    const take = () => { if (!off && !document.hidden) navigator.wakeLock.request('screen').then((x) => { if (off) x.release(); else l = x; }, () => {}); };
    take(); document.addEventListener('visibilitychange', take); return () => { off = true; l?.release(); document.removeEventListener('visibilitychange', take); };
  }, [s.me.prefs.wake]);
  const look = tableOf(s.me), hint = quiet || shut ? '' : word; // до флопа старшую карту и так видно
  return <main data-m={v.mode} data-b={look} ref={root} class={`tbl tone ${v.phase} ${few ? 'few' : ''} ${s.me.prefs.lefty ? 'lefty' : ''}`}>
    <header class="thead">
      <button type="button" class="ic" data-flat="button" aria-label="Выйти из-за стола" onClick={() => (t || (me?.inHand && !me.folded && v.phase !== 'show' && v.phase !== 'idle') ? open('exit') : run('leave'))}><Door size={24} /></button>
      {!t && v.rule && (v.boards[0].length > 0 || v.phase === 'show') ? <div class="tinfo"><RuleTop v={v} key={v.hand} /></div> : <div class="tinfo"><h1>{t ? t.name : v.train ? 'С ботами' : v.modeName}</h1><small>{t && !t.duel && <><b>{t.rank}</b> из {t.left}<i /></>}{fmt(v.sb)}/{fmt(v.bb)}{t?.up > 0 ? <><i />{t.up === 1 ? '×2 со следующей' : `×2 через ${t.up} раздачи`}</> : t && <><i /><Clock size={14} />{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</>}</small></div>}
      {t && v.rule && (v.boards[0].length > 0 || v.phase === 'show') && <RuleTop v={v} key={v.hand} />}
      {v.code && !LOCAL && <button type="button" class="ic" data-flat="button" onClick={() => open('invite')} aria-label={`Код стола ${v.code}, пригласить`}><UserPlus size={24} /></button>}
      <button type="button" class="ic" data-flat="button" aria-label="Правила и комбинации" onClick={() => open('help')}><Help size={24} /></button>
      <button type="button" class="ic chatbtn" data-flat="button" aria-label={`Чат${s.unreadChat ? `, новых: ${s.unreadChat}` : ''}`} onClick={() => { set({ unreadChat: 0 }); open('chat'); }}><Chat size={24} />{s.unreadChat > 0 && <i class="badge">{Math.min(9, s.unreadChat)}</i>}</button>
    </header>
    {look === 'oval' && <i class="rim" aria-hidden="true" />}
    <section class={`ledger c${others.length}`} aria-label="Соперники"><div class="lgl">{others.map((x, k) => <Seat k={k - (others.length - 1) / 2} key={x.id || x.bot + x.i} s={x} v={v} big={L === 'desk' ? 88 : L === 'land' ? 48 : few ? 92 : others.length < 5 ? 78 : 70} />)}</div></section>
    <section class="mid"><div class="potcol"><Pot v={v} /></div><div class="bw"><Board v={v} /></div></section>
    <section class="foot"><Actions v={v} me={me} time={myst ? { v: myv, k: mykey, st: myst } : null} /></section>
    {me && <section class={`mine ${v.turn === v.you ? 'turn' : ''} ${me.folded && me.inHand ? 'out' : ''} ${me.win ? 'won' : ''} h${v.hole}`} aria-label="Ваше место">
      <Hand2 v={v} me={me} peek={s.me.prefs.peek ? lift : null}>{me.cards.map((x, i) => { const c = shut && x >= 0 ? -1 : x; const card = <Flip key={`${v.hand}-${i}-${v.rule?.swap ? c : ''}`} c={c} k="lg" eye={t?.duel === 'open' && i === 0 && v.phase !== 'show'} back={me.back} i={i} d={v.phase === 'show' || v.boards[0].length ? 0 : wait + i * 90} wild={v.rule?.wild} hit={me.win > 0 && (!me.best || me.best.includes(c))} dim={me.win > 0 && me.best && c >= 0 && !me.best.includes(c)} note={shut && x >= 0 ? (i ? '' : 'держите, чтобы увидеть') : c < 0 ? 'видят все, кроме вас' : ''} />; return v.swap ? <button type="button" class={`pick ${picked.includes(i) ? 'on' : ''}`} aria-pressed={picked.includes(i)} aria-label={`Карта ${i + 1}: поменять`} onClick={() => set({ picked: picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i] })}>{card}</button> : card; })}</Hand2>
      <div class="plate self">
        <span class="meb"><Pos v={v} i={v.you} /><Ava cut ava={me.ava} s={96} mood={moodOf(me, v, mb)} />{me.bet > 0 && <span class="mybet"><Bet n={me.bet} /></span>}{mb && <span class={`bub ${REACT[mb.text] ? 'emo' : ''}`} key={mb.ts}><Say t={mb.text} /></span>}</span>
        <div class="emo-w">{emo && <Reacts edit onPick={() => setEmo(false)} />}<button type="button" class="smb" aria-label="Отправить реакцию" aria-expanded={emo} onClick={() => setEmo(!emo)}><Smile size={22} /></button></div>
        <span class="pn"><strong class="stack" aria-label={`У вас ${fmt(me.stack)} фишек`}><Count v={me.stack} /></strong></span>
        <p class="combo" aria-live="polite">{hint.split(' · ').map((x) => <span key={x}>{x}</span>)}</p>
      </div>
    </section>}
    <div class="fx" aria-hidden="true" />
    <aside class="side"><ChatBox log /></aside>
  </main>;
}
