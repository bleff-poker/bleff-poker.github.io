import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { ChevronLeft, MessageCircle, CircleHelp, UserPlus, Check, Smile, Minus, Plus, ArrowUp, LogOut, Play, Undo2, Repeat2, Hand, Timer as Clock } from './icons.jsx';
import { useS, S, set, run, fmt, toast } from './store.js';
import { Ava, Card, Num, REACT, RuleTile, Say, Suit, Tile, open } from './ui.jsx';

const LAST = { sb: 'блайнд', bb: 'блайнд', fold: 'пас', check: 'чек', call: 'колл', bet: 'ставка', raise: 'рейз', allin: 'олл-ин', swap1: 'сменил 1', swap2: 'сменил 2', keep: 'оставил' };
const TONE = { fold: 'mutd', raise: 'hot', bet: 'hot', allin: 'hot' };

// у соседей хватает названия комбинации: «Две пары: тузы и шестёрки» → «Две пары»
const short = (t) => [...new Set(t.split(' · ').map((x) => x.replace(/:.*| до .*/, '')))].join(' · ');
const useTimer = (v, on) => { const key = on ? `${v.hand}|${v.turn}|${v.phase}|${v.pot}|${v.turnMs}` : ''; return [key, useMemo(() => on && { animationDuration: `${v.turnMs}ms`, animationDelay: `${v.left - v.turnMs}ms` }, [key])]; };

function Seat({ s, v, big }) {
  const turn = v.turn === s.i, b = S.bubbles[s.id ?? ''] || Object.values(S.bubbles).find((x) => x.seat === s.i && s.bot), [key, st] = useTimer(v, turn);
  const show = v.phase === 'show', idle = s.offline ? 'нет связи' : s.away ? 'отошёл' : !s.inHand ? (s.stack ? 'ждёт' : 'без фишек') : '';
  const tag = s.combo && !s.folded ? [short(s.combo), 'combo'] : idle ? [idle, 'mutd'] : s.allin ? ['олл-ин', 'hot'] : s.last ? [LAST[s.last], TONE[s.last] || ''] : null;
  return <button type="button" data-i={s.i} class={`seat ${turn ? 'turn' : ''} ${s.folded || !s.inHand ? 'out' : ''} ${s.win ? 'won' : ''} h${v.hole}`} onClick={() => open('player', { id: s.id, bot: s.bot })} aria-label={`${s.name}, ${fmt(s.stack)} фишек${tag ? ', ' + tag[0] : ''}`}>
    <span class="head"><Ava key={key} ava={s.ava} bot={s.bot} s={big} timer={st || undefined} />{v.button === s.i && <i class="d" title="Дилер">D</i>}{b && <span class={`bub ${REACT[b.text] ? 'emo' : ''}`} key={b.ts}><Say t={b.text} /></span>}</span>
    <span class="minis">{s.cards.map((c, i) => <Card key={`${v.hand}-${i}-${c}`} c={c} k="xs" back={s.back} i={i} wild={v.rule?.wild} dim={s.best && c >= 0 && !s.best.includes(c)} />)}</span>
    <span class="who"><b>{s.name}</b><span class="stk">{s.win ? <Num v={s.win} sign /> : fmt(s.stack)}</span></span>
    <span class="under">{s.bet > 0 && !show ? <span class="bet">{fmt(s.bet)}</span> : tag && <span class={`tag ${tag[1]}`}>{tag[0]}</span>}</span>
  </button>;
}

function Board({ v }) {
  const best = v.phase === 'show' && v.result?.kind === 'show' ? new Set(v.seats.flatMap((s) => (s?.win && s.best) || [])) : null;
  if (v.boards[0].length === 0 && v.rule && v.phase !== 'show') return <div class="rule-big" key={v.hand}><RuleTile id={v.rule.id} s={36} /><h2>{v.rule.name}{v.rule.trump !== undefined && <Suit s={v.rule.trump} size={22} />}</h2><p>{v.rule.text}</p></div>;
  return <div class={`boards n${v.boards.length} m${v.slots}`}>{v.boards.map((b, bi) => <div class="board" key={bi}>{Array.from({ length: v.slots }, (_, i) => (i < b.length ? <Card key={`${v.hand}-${i}-${b[i]}`} c={b[i]} k="md" i={i < 3 ? i : 0} wild={v.rule?.wild} dim={best && b[i] >= 0 && !best.has(b[i])} hit={best?.has(b[i])} note={b[i] < 0 ? 'туман' : ''} /> : <span class="slot" key={'s' + i} />))}</div>)}</div>;
}

function Pot({ v }) {
  if (v.phase === 'show' && v.result?.winners.length) {
    const w = v.result.winners, me = w.find((x) => x.i === v.you), top = v.seats[w[0].i];
    return <div class="pot res" aria-live="polite"><span class="winrow">{w.slice(0, 3).map((x) => { const p = v.seats[x.i]; return p && <Ava key={x.i} ava={p.ava} bot={p.bot} s={38} />; })}</span><strong class={me ? 'ours' : ''}>{me ? `+${fmt(me.amount)}` : w.length > 2 ? `${w[0].name} и ещё ${w.length - 1}` : w.map((x) => x.name).join(' и ')}</strong><small>{v.result.kind === 'fold' ? (me ? 'Все спасовали' : `Забирает ${fmt(w[0].amount)}, все спасовали`) : me?.combo || w[0].combo}</small></div>;
  }
  if (v.phase === 'idle') return <div class="pot"><small>{v.tour ? 'Турнир начинается' : 'Ждём игроков'}</small>{v.code && <button type="button" class="btn sm" onClick={() => open('invite')}><UserPlus size={16} />Позвать</button>}</div>;
  return <div class="pot"><small>Банк</small><strong key={v.pot}>{fmt(v.pot)}</strong>{v.rule && v.boards[0].length > 0 && <button type="button" class="rule-tag" onClick={() => toast(v.rule.text)}><RuleTile id={v.rule.id} s={15} />{v.rule.name}{v.rule.trump !== undefined && <Suit s={v.rule.trump} size={13} />}</button>}</div>;
}

function MyTimer({ v }) { const [key, st] = useTimer(v, true); return <span class="timer" key={key} aria-hidden="true"><i style={st} /></span>; }
function Actions({ v, me }) {
  const L = v.legal, [raise, setRaise] = useState(false), [to, setTo] = useState(0), [pre, setPre] = useState(false), [busy, setBusy] = useState(false);
  const turnKey = `${v.hand}|${v.phase}|${v.pot}|${v.turn}`;
  useEffect(() => { setBusy(false); setRaise(false); if (L) { setTo(L.minTo); if (pre) { setPre(false); act(L.toCall ? 'fold' : 'check'); } } }, [turnKey]);
  useEffect(() => { setPre(false); }, [v.hand]);
  const act = (a, t) => { setBusy(true); setRaise(false); run('act', { a, to: t, hand: v.hand }, null); setTimeout(() => setBusy(false), 1200); };
  const potTo = (k) => L && Math.max(L.minTo, Math.min(L.maxTo, Math.round((v.seats.reduce((m, s) => Math.max(m, s?.bet || 0), 0) + (v.pot + L.toCall) * k) / v.sb) * v.sb));
  const bump = (d) => setTo((x) => { const n = x + d * v.bb; return n + v.sb > L.maxTo ? L.maxTo : Math.max(L.minTo, n); });
  useEffect(() => {
    if (!L) return;
    const k = (e) => { if (S.sheet || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if (e.code === 'KeyF' && L.toCall) act('fold'); if (e.code === 'KeyC') act(L.toCall ? 'call' : 'check'); if (e.code === 'KeyR' && L.canRaise) { if (raise || S.layout === 'desk') act('raise', to); else setRaise(true); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  if (!me) return null;
  if (!me.stack && !me.inHand || (!me.stack && v.phase === 'show' && !v.tour)) return <div class="acts two"><button type="button" class="btn" data-glass="button" onClick={() => run('leave')}><LogOut size={18} />Встать</button><button type="button" class="btn pri" data-glass="button" onClick={() => run('rebuy')}>Ещё {fmt(v.buy)}</button></div>;
  if (me.away) return <div class="acts one"><button type="button" class="btn pri" data-glass="button" onClick={() => run('back')}><Play size={17} fill="currentColor" />Вернуться</button></div>;
  if (v.phase === 'swap') return v.swap ? <SwapActs v={v} /> : <div class="acts idle"><p>Остальные меняют карты</p></div>;
  if (!L) {
    const wait = me.inHand && !me.folded && !me.allin && v.phase !== 'show' && v.turn >= 0;
    return <div class="acts idle">{wait ? <button type="button" class="btn pre" data-glass="button" aria-pressed={pre} onClick={() => setPre(!pre)}><i>{pre && <Check size={13} strokeWidth={3.4} />}</i>Чек или пас</button> : <p>{v.phase === 'idle' ? '' : me.allin && !me.folded && v.phase !== 'show' ? 'Вы в олл-ине' : !me.inHand ? 'Вы в следующей раздаче' : me.folded && v.phase !== 'show' ? 'Вы спасовали' : ''}</p>}</div>;
  }
  const isBet = !v.seats.some((s) => s?.bet > 0), all = to >= L.maxTo, desk = S.layout === 'desk';
  const picker = L.canRaise && <div class="raise">
    <div class="presets">{[['½', 0.5], ['¾', 0.75], ['Банк', 1]].map(([t, k]) => <button type="button" aria-label={k < 1 ? `${t} банка` : t} class={to === potTo(k) ? 'on' : ''} onClick={() => setTo(potTo(k))}>{t}</button>)}<button type="button" class={all ? 'on' : ''} onClick={() => setTo(L.maxTo)}>Олл-ин</button></div>
    <div class="slide"><button type="button" class="ic" data-glass="button" aria-label="Меньше" onClick={() => bump(-1)}><Minus size={17} strokeWidth={2.6} /></button><span class="rng" data-glass="slider"><input type="range" aria-label="Размер ставки" min={L.minTo} max={L.maxTo} step={v.sb} value={to} onInput={(e) => { const x = +e.target.value; setTo(x + v.sb > L.maxTo ? L.maxTo : Math.max(L.minTo, x)); }} /></span><button type="button" class="ic" data-glass="button" aria-label="Больше" onClick={() => bump(1)}><Plus size={17} strokeWidth={2.6} /></button></div>
  </div>;
  return <div class={`acts turn ${raise ? 'raising' : ''}`}>
    <MyTimer v={v} />
    {(raise || desk) && picker}
    <div class="btns">
      {raise && !desk ? <button type="button" class="btn" data-glass="button" aria-label="Назад" onClick={() => setRaise(false)}><Undo2 size={18} />Назад</button> : <button type="button" class="btn" data-glass="button" disabled={busy || !L.toCall} onClick={() => act('fold')}>Пас</button>}
      {!(raise && !desk) && <button type="button" class="btn" data-glass="button" disabled={busy} onClick={() => act(L.toCall ? 'call' : 'check')}>{L.toCall ? <>{L.toCall >= me.stack ? 'Олл-ин' : 'Колл'} <b>{fmt(L.toCall)}</b></> : 'Чек'}</button>}
      {L.canRaise && (raise || desk ? <button type="button" class="btn pri" data-glass="button" disabled={busy} onClick={() => act('raise', to)}>{all ? 'Олл-ин' : isBet ? 'Ставка' : 'Рейз'} <b>{fmt(to)}</b></button> : <button type="button" class="btn pri" data-glass="button" disabled={busy} onClick={() => (L.minTo >= L.maxTo ? act('raise', L.maxTo) : setRaise(true))}>{L.minTo >= L.maxTo ? 'Олл-ин' : isBet ? 'Ставка' : 'Рейз'}</button>)}
    </div>
  </div>;
}
function SwapActs({ v }) {
  const n = S.picked?.length || 0;
  return <div class="acts turn"><MyTimer v={{ ...v, turn: 99 }} /><div class="btns"><button type="button" class="btn" data-glass="button" onClick={() => { set({ picked: [] }); run('swap', { idx: [] }); }}><Hand size={18} />Оставить</button><button type="button" class="btn pri" data-glass="button" disabled={!n} onClick={() => { run('swap', { idx: S.picked }); set({ picked: [] }); }}><Repeat2 size={18} />{n ? `Поменять ${n > 1 ? 'обе' : 'одну'}` : 'Выберите карты'}</button></div></div>;
}

export function Reacts({ onPick }) { return <div class="reacts">{Object.entries(REACT).map(([k, [I, t]]) => <button type="button" aria-label={t} onClick={() => { run('chat', { text: k }); onPick?.(); }}><Tile i={I} s={22} /></button>)}</div>; }
export function Phrases() { return <div class="phrases">{['Хорошая игра', 'Блефуешь?', 'Не верю', 'Повезло', 'Думай быстрее', 'Спасибо'].map((t) => <button type="button" onClick={() => run('chat', { text: t })}>{t}</button>)}</div>; }
export function ChatBox({ log }) {
  const s = useS(), [text, setText] = useState('');
  return <div class="chatbox">
    {log && <div class="log" aria-label="Ход раздачи">{(s.table?.log || []).slice().reverse().map((l, i, a) => <p key={a.length - i} class={l.kind}>{l.text}</p>)}</div>}
    <div class="msgs">{s.chat.length ? s.chat.slice().reverse().map((m) => { const w = m.who, my = m.from === s.me.id; return <p key={m.ts + m.from} class={my ? 'my' : ''}>{!my && w && <Ava ava={w.ava} bot={w.bot} s={26} />}<span>{!my && <b>{m.name}</b>}<Say t={m.text} /></span></p>; }) : <div class="none"><MessageCircle size={26} strokeWidth={1.7} /><small>Пока тихо</small></div>}</div>
    <Reacts /><Phrases />
    <form class="compose" onSubmit={(e) => { e.preventDefault(); if (text.trim()) run('chat', { text }, () => setText('')); }}><input aria-label="Сообщение за столом" placeholder="Сообщение" maxLength={140} value={text} onInput={(e) => setText(e.target.value)} /><button class="ic pri" type="submit" aria-label="Отправить" disabled={!text.trim()}><ArrowUp size={18} strokeWidth={2.8} /></button></form>
  </div>;
}
export const copy = (code, what = 'Код') => { const ok = () => toast(`${what} «${code}»: скопировано`, 'good'); try { navigator.clipboard.writeText(code).then(ok, () => toast(`${what}: ${code}`)); } catch { toast(`${what}: ${code}`); } };

// Ставки уходят в банк, банк уходит победителю. Считаем по раскладке, а не по экрану: стол бывает повёрнут и уменьшен
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function useFly(root, v) {
  const was = useRef({});
  useLayoutEffect(() => {
    const el = root.current, p = was.current, at = (q) => { let n = el.querySelector(q), x = 0, y = 0; if (!n) return null; x = n.offsetWidth / 2; y = n.offsetHeight / 2; while (n && n !== el) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return [x, y]; };
    const seat = (i) => at(i === v.you ? '.mine .stack' : `.seat[data-i="${i}"] .head`), bets = v.seats.map((s) => s?.bet || 0);
    const fly = (a, b, d) => { if (!a || !b) return; for (let k = 0; k < 3; k++) { const c = document.createElement('i'); c.className = 'flychip'; el.append(c); const t = ([x, y], z) => `translate(${x - 8}px, ${y - 8}px) scale(${z})`; c.animate([{ transform: t(a, 0.7), opacity: 0 }, { opacity: 1, offset: 0.15 }, { opacity: 1, offset: 0.8 }, { transform: t(b, 0.8), opacity: 0 }], { duration: 480, delay: d + k * 70, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'both' }).onfinish = () => c.remove(); } };
    if (!calm.matches && p.hand === v.hand) {
      if (p.bets?.some(Boolean) && (!bets.some(Boolean) || (v.phase === 'show' && p.phase !== 'show'))) p.bets.forEach((b, i) => b && fly(seat(i), at('.pot'), 0));
      if (v.phase === 'show' && p.phase !== 'show') v.result?.winners.forEach((w) => fly(at('.pot'), seat(w.i), 520));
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
  const hint = s.me.prefs.hint === false && v.phase !== 'show' ? '' : me?.combo || v.hint;
  return <main data-m={v.mode} ref={root} class={`tbl ${v.phase} ${few ? 'few' : ''}`}>
    <header class="thead">
      <button type="button" class="ic" data-glass="button" aria-label="Выйти из-за стола" onClick={() => (t || (me?.inHand && !me.folded && v.phase !== 'show' && v.phase !== 'idle') ? open('exit') : run('leave'))}><ChevronLeft size={20} strokeWidth={2.4} /></button>
      <div class="tinfo"><h1>{t ? t.name : v.modeName}</h1><small>{t && <><b>{t.rank}</b> из {t.left}<i /></>}{fmt(v.sb)}/{fmt(v.bb)}{t && <><i /><Clock size={11} strokeWidth={2.6} />{Math.floor(left / 60)}:{String(left % 60).padStart(2, '0')}</>}</small></div>
      {v.code && <button type="button" class="ic" data-glass="button" onClick={() => open('invite')} aria-label={`Код стола ${v.code}, пригласить`}><UserPlus size={17} strokeWidth={2.2} /></button>}
      <button type="button" class="ic" data-glass="button" aria-label="Правила и комбинации" onClick={() => open('help')}><CircleHelp size={18} strokeWidth={2.2} /></button>
      <button type="button" class="ic chatbtn" data-glass="button" aria-label="Чат" onClick={() => { set({ unreadChat: 0 }); open('chat'); }}><MessageCircle size={17} strokeWidth={2.2} />{s.unreadChat > 0 && <i class="dot" />}</button>
    </header>
    <section class={`ledger c${others.length}`} aria-label="Соперники"><div class="lgl" data-glass="panel">{others.map((x) => <Seat key={x.id || x.bot + x.i} s={x} v={v} big={L === 'desk' ? 58 : L === 'land' ? 36 : few ? 58 : 46} />)}</div></section>
    <section class="mid"><Pot v={v} /><Board v={v} /></section>
    {me && <section class={`mine ${v.turn === v.you ? 'turn' : ''} ${me.folded && me.inHand ? 'out' : ''} h${v.hole}`} aria-label="Ваши карты">
      <div class="hand">{me.cards.map((c, i) => { const card = <Card key={`${v.hand}-${i}-${c}`} c={c} k="lg" back={me.back} i={i} wild={v.rule?.wild} dim={me.best && !me.best.includes(c)} hit={me.win > 0 && me.best?.includes(c)} note={c < 0 ? 'видят все, кроме вас' : ''} />; return v.swap ? <button type="button" class={`pick ${picked.includes(i) ? 'on' : ''}`} aria-pressed={picked.includes(i)} aria-label={`Карта ${i + 1}: поменять`} onClick={() => set({ picked: picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i] })}>{card}</button> : card; })}</div>
      <div class="self">{hint && <p class="hint"><span>{hint}</span></p>}<strong class="stack">{fmt(me.stack)}{v.button === v.you && <i class="d" title="Дилер">D</i>}</strong><small>{me.bet > 0 ? `ставка ${fmt(me.bet)}` : me.last && me.last !== 'fold' ? LAST[me.last] : ''}</small></div>
      <div class="emo-w">{emo && <Reacts onPick={() => setEmo(false)} />}<button type="button" class="ic" data-glass="button" aria-label="Реакция" aria-expanded={emo} onClick={() => setEmo(!emo)}>{mb && REACT[mb.text] ? <Say t={mb.text} /> : <Smile size={19} strokeWidth={2.2} />}</button></div>
    </section>}
    <section class="foot"><Actions v={v} me={me} /></section>
    <aside class="side"><ChatBox log /></aside>
  </main>;
}
