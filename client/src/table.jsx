import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { Door, Chat, Help, UserPlus, Check, Smile, Minus, Plus, ArrowUp, Timer as Clock } from './icons.jsx';
import { useS, S, set, run, fmt, toast } from './store.js';
import { Ava, Coin, Flip, Num, tableOf, REACT, RuleTile, Say, Slide, Suit, glass, open, turned as isTurned } from './ui.jsx';

const LAST = { sb: 'SB', bb: 'BB', fold: 'Fold', check: 'Check', call: 'Call', bet: 'Bet', raise: 'Raise', allin: 'All-in', swap1: 'сменил 1', swap2: 'сменил 2', keep: 'оставил' };
const TONE = { fold: 'mutd', raise: 'hot', bet: 'hot', allin: 'hot' };

// у соседей хватает названия комбинации: «Две пары: тузы и шестёрки» → «Две пары»
const short = (t) => [...new Set(t.split(' · ').map((x) => x.replace(/:.*| до .*/, '')))].join(' · ');
const useTimer = (v, on) => { const key = on ? `${v.hand}|${v.turn}|${v.phase}|${v.pot}|${v.turnMs}` : ''; return [key, useMemo(() => on && { animationDuration: `${v.turnMs}ms`, animationDelay: `${v.left - v.turnMs}ms` }, [key])]; };

function Seat({ s, v, big, k }) {
  const turn = v.turn === s.i, b = S.bubbles[s.id ?? ''] || Object.values(S.bubbles).find((x) => x.seat === s.i && s.bot), [key, st] = useTimer(v, turn);
  const show = v.phase === 'show', idle = s.offline ? 'нет связи' : s.away ? 'отошёл' : !s.inHand ? (s.stack ? 'ждёт' : 'без фишек') : '';
  const tag = s.combo && !s.folded ? [short(s.combo), 'combo'] : idle ? [idle, 'mutd'] : s.allin ? ['All-in', 'hot'] : s.last ? [LAST[s.last], TONE[s.last] || ''] : null;
  return <button type="button" data-i={s.i} class={`seat ${turn ? 'turn' : ''} ${s.folded || !s.inHand ? 'out' : ''} ${s.win ? 'won' : ''} h${v.hole}`} style={{ '--k': Math.abs(k) }} onClick={() => open('player', { id: s.id, bot: s.bot })} aria-label={`${s.name}, ${fmt(s.stack)} фишек${tag ? ', ' + tag[0] : ''}`}>
    <span class="head"><Ava key={key} ava={s.ava} bot={s.bot} s={big} timer={st || undefined} />{v.button === s.i && <i class="d" title="Дилер">D</i>}{b && <span class={`bub ${REACT[b.text] ? 'emo' : ''}`} key={b.ts}><Say t={b.text} /></span>}</span>
    <span class="minis">{s.cards.map((c, i) => <Flip key={`${v.hand}-${i}`} c={c} d={i * 110} k="xs" back={s.back} i={i} wild={v.rule?.wild} dim={!s.win && s.best && c >= 0 && !s.best.includes(c) && !v.result?.winners.length} />)}</span>
    <span class="who"><b>{s.name}</b><span class="stk">{s.win ? <Num v={s.win} sign /> : fmt(s.stack)}</span></span>
    <span class="under">{s.bet > 0 && !show ? <span class="bet">{fmt(s.bet)}</span> : tag && <span class={`tag ${tag[1]}`}>{tag[0]}</span>}</span>
  </button>;
}

function Board({ v }) {
  const best = v.phase === 'show' && v.result?.kind === 'show' ? new Set(v.seats.flatMap((s) => (s?.win && s.best) || [])) : null;
  if (v.boards[0].length === 0 && v.rule && v.phase !== 'show') return <div class="rule-big" key={v.hand}><RuleTile id={v.rule.id} s={40} /><h2>{v.rule.name}{v.rule.trump !== undefined && <Suit s={v.rule.trump} size={22} />}</h2><p>{v.rule.text}</p></div>;
  return <div class={`boards n${v.boards.length} m${v.slots}`}>{v.boards.map((b, bi) => <div class="board" key={bi}>{Array.from({ length: v.slots }, (_, i) => <Flip key={`${v.hand}-${i}`} c={b[i] ?? -1} k="md" back={v.seats[v.you]?.back} i={i} d={i < 3 ? i * 130 : 0} wild={v.rule?.wild} dim={best && b[i] >= 0 && !best.has(b[i])} hit={best?.has(b[i])} note={b[i] < 0 ? 'туман' : ''} />)}</div>)}</div>;
}

function Pot({ v }) {
  if (v.phase === 'show' && v.result?.winners.length) {
    const w = v.result.winners, me = w.find((x) => x.i === v.you), top = v.seats[w[0].i];
    return <div class="pot res" aria-live="polite"><span class="winrow">{w.slice(0, 3).map((x) => { const p = v.seats[x.i]; return p && <Ava key={x.i} ava={p.ava} bot={p.bot} s={38} />; })}</span><strong class={me ? 'ours' : ''}>{me ? `+${fmt(me.amount)}` : w.length > 2 ? `${w[0].name} и ещё ${w.length - 1}` : w.map((x) => x.name).join(' и ')}</strong><small>{v.result.kind === 'fold' ? (me ? 'Все сбросили карты' : `Забирает ${fmt(w[0].amount)}, остальные сбросили`) : me?.combo || w[0].combo}</small></div>;
  }
  if (v.phase === 'idle') return <div class="pot"><small>{v.tour ? 'Турнир начинается' : 'Ждём игроков'}</small>{v.code && <button type="button" class="btn sm" onClick={() => open('invite')}><UserPlus size={20} />Позвать</button>}</div>;
  return <div class="pot"><small>Банк</small><strong key={v.pot}>{fmt(v.pot)}</strong>{v.rule && v.boards[0].length > 0 && <button type="button" class="rule-tag" onClick={() => toast(v.rule.text)}><RuleTile id={v.rule.id} s={18} />{v.rule.name}{v.rule.trump !== undefined && <Suit s={v.rule.trump} size={13} />}</button>}</div>;
}

// Время хода: секунды цифрой и толстая полоса
function MyTimer({ v }) {
  const [key, st] = useTimer(v, true), [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 250); return () => clearInterval(i); }, []);
  const n = Math.max(0, Math.ceil((v.left - (performance.now() - v.at)) / 1000));
  return <span class={`timer ${n <= 5 ? 'hurry' : ''}`}><b>{n}</b><span key={key}><i style={st} /></span></span>;
}
const canFold = (v, me) => me.inHand && !me.folded && !me.allin && v.phase !== 'show' && v.phase !== 'swap' && v.phase !== 'idle';
const fold = (v) => { if (v.legal) run('act', { a: 'fold', hand: v.hand }); else { set({ pre: v.hand }); toast('Сбросим карты, когда дойдёт ход'); } };
// Карты можно смахнуть вверх, это Fold
function Hand2({ v, me, children }) {
  const p = useRef(null), [up, setUp] = useState(0), [gone, setGone] = useState(false), ok = canFold(v, me), far = up > 74;
  useEffect(() => { setGone(false); setUp(0); }, [v.hand]);
  const turned = isTurned(), dist = (e) => (turned ? e.clientX - p.current.x : p.current.y - e.clientY);
  const end = (e) => { if (!p.current) return; const d = dist(e); p.current = null; if (e.type === 'pointerup' && d > 74 && canFold(v, me)) { if (v.legal) { setGone(true); setTimeout(() => setGone(false), 420); } fold(v); } setUp(0); };
  return <div class={`hand ${ok ? 'can' : ''} ${gone ? 'gone' : ''} ${up ? 'pull' : ''}`} style={up ? { transform: `translateY(${-up}px)` } : undefined} onPointerDown={(e) => { if (!ok || e.button) return; p.current = { x: e.clientX, y: e.clientY }; e.currentTarget.setPointerCapture(e.pointerId); }} onPointerMove={(e) => { if (p.current) setUp(Math.max(0, Math.min(130, dist(e)))); }} onPointerUp={end} onPointerCancel={end}>{children}{up > 12 && <span class={`pulltag ${far ? 'on' : ''}`}>{far ? 'Отпустите: Fold' : 'Fold'}</span>}</div>;
}
function Actions({ v, me }) {
  const L = v.legal, [raise, setRaise] = useState(false), [to, setTo] = useState(0), [busy, setBusy] = useState(false), [sure, setSure] = useState(''), born = useRef(0), pre = S.pre === v.hand;
  const turnKey = `${v.hand}|${v.phase}|${v.pot}|${v.turn}`;
  useEffect(() => { setBusy(false); setRaise(false); setSure(''); born.current = performance.now(); if (L) { setTo(L.minTo); if (pre) { set({ pre: 0 }); act(L.toCall ? 'fold' : 'check'); } } }, [turnKey]);
  const act = (a, t) => { setBusy(true); setRaise(false); setSure(''); run('act', { a, to: t, hand: v.hand }, null); setTimeout(() => setBusy(false), 1200); };
  // Кнопки появились только что: случайное нажатие не засчитываем. All-in просим подтвердить
  const tap = (a, t, big) => { if (performance.now() - born.current < 450) return; if (big && sure !== a) { setSure(a); return; } act(a, t); };
  useEffect(() => { if (!sure) return; const i = setTimeout(() => setSure(''), 3500); return () => clearTimeout(i); }, [sure]);
  const potTo = (k) => L && Math.max(L.minTo, Math.min(L.maxTo, Math.round((v.seats.reduce((m, s) => Math.max(m, s?.bet || 0), 0) + (v.pot + L.toCall) * k) / v.sb) * v.sb));
  const put = (x) => { setSure(''); setTo(x); }, bump = (d) => { setSure(''); setTo((x) => { const n = x + d * v.bb; return n + v.sb > L.maxTo ? L.maxTo : Math.max(L.minTo, n); }); };
  const all = L && to >= L.maxTo, callAll = L && L.toCall >= me.stack;
  useEffect(() => {
    if (!L) return;
    const k = (e) => { if (e.repeat || S.sheet || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if (e.code === 'KeyF') tap('fold'); if (e.code === 'KeyC') tap(L.toCall ? 'call' : 'check', 0, callAll); if (e.code === 'KeyR' && L.canRaise) { if (raise) tap('raise', to, all); else setRaise(true); } if (e.code === 'Escape') setRaise(false); };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  if (!me) return null;
  if (!me.stack && !me.inHand || (!me.stack && v.phase === 'show' && !v.tour)) return <div class="acts two"><button type="button" class="abtn" onClick={() => run('leave')}><b>Встать</b></button><button type="button" class="abtn main" onClick={() => run('rebuy')}><b>Докупить</b><small>{fmt(v.buy)}</small></button></div>;
  if (me.away) return <div class="acts one"><button type="button" class="abtn main" onClick={() => run('back')}><b>Вернуться в игру</b></button></div>;
  if (v.phase === 'swap') return v.swap ? <SwapActs v={v} /> : <div class="acts idle"><p>Остальные меняют карты</p></div>;
  if (!L) {
    const wait = me.inHand && !me.folded && !me.allin && v.phase !== 'show' && v.turn >= 0;
    return <div class="acts idle">{wait ? <button type="button" class="btn pre" aria-pressed={pre} onClick={() => set({ pre: pre ? 0 : v.hand })}><i>{pre && <Check size={16} />}</i>Заранее: Check или Fold</button> : <p>{v.phase === 'idle' ? '' : me.allin && !me.folded && v.phase !== 'show' ? 'Вы пошли All-in' : !me.inHand ? 'Вы в следующей раздаче' : me.folded && v.phase !== 'show' ? 'Вы сбросили карты' : ''}</p>}</div>;
  }
  const word = v.seats.some((s) => s?.bet > 0) ? 'Raise' : 'Bet', only = L.minTo >= L.maxTo;
  const opts = L.canRaise && [['Мин.', L.minTo], ['½ банка', potTo(0.5)], ['Банк', potTo(1)], ['All-in', L.maxTo]];
  const picker = L.canRaise && !only && <div class="raise">
    <div class="rsum"><button type="button" class="ic" aria-label="Меньше" disabled={to <= L.minTo} onClick={() => bump(-1)}><Minus size={24} /></button><div><strong aria-live="polite">{fmt(to)}</strong><small>{all ? 'Все ваши фишки' : `Останется ${fmt(L.maxTo - to)}`}</small></div><button type="button" class="ic" aria-label="Больше" disabled={all} onClick={() => bump(1)}><Plus size={24} /></button></div>
    <Slide label="Размер ставки" text={fmt(to)} pos={(to - L.minTo) / (L.maxTo - L.minTo || 1)} onPos={(f) => { const x = L.minTo + Math.round((f * (L.maxTo - L.minTo)) / v.sb) * v.sb; put(f > 0.995 || x > L.maxTo ? L.maxTo : x); }} onStep={bump} />
    <div class="presets">{opts.map(([t, n], i) => <button type="button" key={t} class={to === n && opts.findIndex((o) => o[1] === n) === i ? 'on' : ''} onClick={() => put(n)}><b>{t}</b><small>{fmt(n)}</small></button>)}</div>
  </div>;
  const doRaise = <button type="button" class="abtn hot" disabled={busy} onClick={() => tap('raise', only ? L.maxTo : to, all || only)}><b>{sure === 'raise' ? (only ? 'Точно?' : 'Точно All-in?') : all || only ? 'All-in' : word === 'Bet' ? 'Bet' : 'Raise до'}</b><small>{fmt(only ? L.maxTo : to)}</small></button>;
  return <div class={`acts turn ${raise ? 'raising' : ''}`}>
    <MyTimer v={v} />
    {raise && picker}
    <div class="btns">{raise ? <><button type="button" class="abtn" onClick={() => setRaise(false)}><b>Назад</b></button>{doRaise}</> : <>
      <button type="button" class="abtn fold" disabled={busy} onClick={() => tap('fold')}><b>Fold</b></button>
      <button type="button" class="abtn main" disabled={busy} onClick={() => tap(L.toCall ? 'call' : 'check', 0, callAll)}><b>{sure === 'call' ? 'Точно?' : !L.toCall ? 'Check' : callAll ? 'All-in' : 'Call'}</b>{L.toCall > 0 && <small>{fmt(Math.min(L.toCall, me.stack))}</small>}</button>
      {L.canRaise && (only ? doRaise : <><button type="button" class="abtn hot" disabled={busy} onClick={() => tap('raise', L.minTo)}><b>{word}</b><small>{word === 'Raise' ? 'до ' : ''}{fmt(L.minTo)}</small></button>
        <button type="button" class="abtn own" disabled={busy} onClick={() => { if (performance.now() - born.current > 450) setRaise(true); }}><b>Своя</b><small>ставка</small></button></>)}
    </>}</div>
  </div>;
}
function SwapActs({ v }) {
  const n = S.picked?.length || 0;
  return <div class="acts turn"><MyTimer v={{ ...v, turn: 99 }} /><div class="btns"><button type="button" class="abtn" onClick={() => { set({ picked: [] }); run('swap', { idx: [] }); }}><b>Оставить</b></button><button type="button" class="abtn main" disabled={!n} onClick={() => { run('swap', { idx: S.picked }); set({ picked: [] }); }}><b>{n ? `Поменять ${n > 1 ? 'обе' : 'одну'}` : 'Выберите карты'}</b></button></div></div>;
}

export function Reacts({ onPick }) { return <div class="reacts">{Object.entries(REACT).map(([k, [I, t]]) => <button type="button" aria-label={t} onClick={() => { run('chat', { text: k }); onPick?.(); }}><span class="em">{I}</span></button>)}</div>; }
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

// Ставки уходят в банк, банк уходит победителю. Считаем по раскладке, а не по экрану: стол бывает повёрнут и уменьшен
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function useFly(root, v) {
  const was = useRef({});
  useLayoutEffect(() => {
    const el = root.current, p = was.current, at = (q) => { let n = el.querySelector(q), x = 0, y = 0; if (!n) return null; x = n.offsetWidth / 2; y = n.offsetHeight / 2; while (n && n !== el) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y]; };
    const seat = (i) => at(i === v.you ? '.mine .meb' : `.seat[data-i="${i}"] .head`), bets = v.seats.map((s) => s?.bet || 0);
    const fly = (a, b, d) => { if (!a || !b) return; for (let k = 0; k < 3; k++) { const c = document.createElement('i'); c.className = 'flychip'; el.append(c); const t = ([x, y], z) => `translate(${x - 8}px, ${y - 8}px) scale(${z})`; c.animate([{ transform: t(a, 0.7), opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { transform: t(b, 0.8), opacity: 0 }], { duration: 480, delay: d + k * 70, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' }).onfinish = () => c.remove(); } };
    if (!calm.matches && p.hand === v.hand) {
      if (p.bets?.some(Boolean) && (!bets.some(Boolean) || (v.phase === 'show' && p.phase !== 'show'))) p.bets.forEach((b, i) => b && fly(seat(i), at('.pot'), 0));
      if (v.phase === 'show' && p.phase !== 'show') v.result?.winners.forEach((w) => fly(at('.pot'), seat(w.i), 1000));
    }
    was.current = { hand: v.hand, bets, phase: v.phase };
  }, [v]);
}

export function TableScreen() {
  const s = useS(), v = s.table, me = v.you >= 0 ? v.seats[v.you] : null, picked = s.picked || [], [emo, setEmo] = useState(false);
  useEffect(() => { if (picked.length) set({ picked: [] }); }, [v.hand, v.swap]);
  useEffect(() => { if (!emo) return; const f = (e) => { if (!e.target.closest('.emo-w')) setEmo(false); }; addEventListener('pointerdown', f); return () => removeEventListener('pointerdown', f); }, [emo]);
  const root = useRef(); useFly(root, v);
  const n = v.seats.length, others = Array.from({ length: n - 1 }, (_, k) => v.seats[(v.you + 1 + k) % n]).filter(Boolean), t = v.tour, few = others.length < 3, L = s.layout;
  const [, tick] = useState(0); useEffect(() => { if (!t) return; const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, [!!t]);
  const left = t && Math.max(0, Math.round((t.nextIn - (performance.now() - v.at)) / 1000)), mb = me && S.bubbles[me.id];
  const word = me?.combo || v.hint || '', quiet = v.phase === 'show' ? me?.win > 0 : s.me.prefs.hint === false || (!v.boards[0].length && word.startsWith('Старшая'));
  const look = tableOf(s.me), hint = quiet ? '' : word; // до флопа старшую карту и так видно, а победу называет банк
  return <main data-m={v.mode} data-b={look} ref={root} class={`tbl tone ${v.phase} ${few ? 'few' : ''}`}>
    <header class="thead">
      <button type="button" class="ic" {...glass('button')} aria-label="Выйти из-за стола" onClick={() => (t || (me?.inHand && !me.folded && v.phase !== 'show' && v.phase !== 'idle') ? open('exit') : run('leave'))}><Door size={24} /></button>
      <div class="tinfo"><h1>{t ? t.name : v.modeName}</h1><small>{t && <><b>{t.rank}</b> из {t.left}<i /></>}{fmt(v.sb)}/{fmt(v.bb)}{t && <><i /><Clock size={14} />{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</>}</small></div>
      {v.code && <button type="button" class="ic" {...glass('button')} onClick={() => open('invite')} aria-label={`Код стола ${v.code}, пригласить`}><UserPlus size={24} /></button>}
      <button type="button" class="ic" {...glass('button')} aria-label="Правила и комбинации" onClick={() => open('help')}><Help size={24} /></button>
      <button type="button" class="ic chatbtn" {...glass('button')} aria-label={`Чат${s.unreadChat ? `, новых: ${s.unreadChat}` : ''}`} onClick={() => { set({ unreadChat: 0 }); open('chat'); }}><Chat size={24} />{s.unreadChat > 0 && <i class="badge">{Math.min(9, s.unreadChat)}</i>}</button>
    </header>
    {look === 'oval' && <i class="rim" aria-hidden="true" />}
    <section class={`ledger c${others.length}`} aria-label="Соперники"><div class="lgl">{others.map((x, k) => <Seat k={k - (others.length - 1) / 2} key={x.id || x.bot + x.i} s={x} v={v} big={L === 'desk' ? 58 : L === 'land' ? 36 : few ? 58 : 46} />)}</div></section>
    <section class="mid"><Pot v={v} /><div class="bw"><Board v={v} />{me && <p class="hint">{hint}</p>}</div></section>
    <section class="foot"><Actions v={v} me={me} /></section>
    {me && <section class={`mine ${v.turn === v.you ? 'turn' : ''} ${me.folded && me.inHand ? 'out' : ''} ${me.win ? 'won' : ''} h${v.hole}`} aria-label="Ваши карты">
      <div class="emo-w">{emo && <Reacts onPick={() => setEmo(false)} />}<button type="button" class="meb" aria-label="Отправить реакцию" aria-expanded={emo} onClick={() => setEmo(!emo)}><span class="head"><Ava ava={me.ava} s={L === 'land' ? 38 : 46} /><i class="smi"><Smile size={16} /></i>{mb && <span class={`bub ${REACT[mb.text] ? 'emo' : ''}`} key={mb.ts}><Say t={mb.text} /></span>}</span></button><strong class={`stack ${me.stack > 9999 ? 'lng' : ''}`} aria-label={`У вас ${fmt(me.stack)} фишек`}><Coin s={15} />{fmt(me.stack)}</strong></div>
      <Hand2 v={v} me={me}>{me.cards.map((c, i) => { const card = <Flip key={`${v.hand}-${i}-${v.rule?.swap ? c : ''}`} c={c} k="lg" back={me.back} i={i} d={v.phase === 'show' ? 0 : 420 + i * 140} wild={v.rule?.wild} hit={me.win > 0} note={c < 0 ? 'видят все, кроме вас' : ''} />; return v.swap ? <button type="button" class={`pick ${picked.includes(i) ? 'on' : ''}`} aria-pressed={picked.includes(i)} aria-label={`Карта ${i + 1}: поменять`} onClick={() => set({ picked: picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i] })}>{card}</button> : card; })}</Hand2>
      <div class="self">{v.button === v.you && <i class="d" title="Дилер">D</i>}{me.bet > 0 && <span class="bet" aria-label={`Ваша ставка ${fmt(me.bet)}`}>{fmt(me.bet)}</span>}</div>
    </section>}
    <aside class="side"><ChatBox log /></aside>
  </main>;
}
