import { useEffect, useMemo, useState } from 'preact/hooks';
import { ArrowLeft, MessageCircle, CircleHelp, Copy } from 'lucide-preact';
import { useS, S, set, run, fmt, toast } from './store.js';
import { Card, Num, Suit, open } from './ui.jsx';

const LAST = { sb: 'малый блайнд', bb: 'большой блайнд', fold: 'пас', check: 'чек', call: 'колл', bet: 'ставка', raise: 'рейз', allin: 'олл-ин', swap1: 'меняет одну', swap2: 'меняет обе', keep: 'не меняет' };

function Timer({ v }) {
  const key = `${v.hand}|${v.turn}|${v.phase}|${v.pot}|${v.turnMs}`;
  const st = useMemo(() => ({ animationDuration: `${v.turnMs}ms`, animationDelay: `${v.left - v.turnMs}ms` }), [key]);
  return <span class="timer" key={key} aria-hidden="true"><i style={st} /></span>;
}

function Seat({ s, v }) {
  const turn = v.turn === s.i, b = S.bubbles[s.id ?? ''] || Object.values(S.bubbles).find((x) => x.seat === s.i && s.bot);
  const status = b ? `«${b.text}»` : s.combo && !s.folded ? s.combo : s.last ? LAST[s.last] : s.offline ? 'нет связи' : s.away ? 'отошёл' : !s.inHand ? (s.stack ? 'ждёт раздачу' : 'без фишек') : s.allin ? 'олл-ин' : s.bot ? 'бот' : '';
  return <button type="button" class={`seat ${turn ? 'turn' : ''} ${s.folded ? 'out' : ''} ${s.win ? 'won' : ''} h${v.hole}`} onClick={() => open('player', { id: s.id, bot: s.bot })}>
    <span class="minis">{s.cards.map((c, i) => <Card key={`${v.hand}-${i}-${c}`} c={c} k="xs" back={s.back} i={i} wild={v.rule?.wild} dim={s.best && c >= 0 && !s.best.includes(c)} />)}</span>
    <span class="who"><b>{s.name}{v.button === s.i && <i class="d" title="Дилер">D</i>}</b><small class={b ? 'say' : ''}>{status}</small></span>
    <span class="bet">{s.bet > 0 && fmt(s.bet)}</span>
    <span class="stk">{s.win ? <Num v={s.win} sign /> : fmt(s.stack)}</span>
    {turn && <Timer v={v} />}
  </button>;
}

function Board({ v }) {
  const best = v.phase === 'show' && v.result?.kind === 'show' ? new Set(v.seats.flatMap((s) => (s?.win && s.best) || [])) : null;
  const flat = v.boards[0].length === 0;
  if (flat && v.rule && v.phase !== 'show') return <div class="rule-big" key={v.hand}><h2>{v.rule.name}{v.rule.trump !== undefined && <Suit s={v.rule.trump} size={30} />}</h2><p>{v.rule.text}</p></div>;
  return <div class={`boards n${v.boards.length} m${v.slots}`}>{v.boards.map((b, bi) => <div class="board" key={bi}>{Array.from({ length: v.slots }, (_, i) => (i < b.length ? <Card key={`${v.hand}-${i}-${b[i]}`} c={b[i]} k="md" i={i < 3 ? i : 0} wild={v.rule?.wild} dim={best && b[i] >= 0 && !best.has(b[i])} hit={best?.has(b[i])} note={b[i] < 0 ? 'туман' : ''} /> : <span class="slot" key={'s' + i} />))}</div>)}</div>;
}

function Pot({ v }) {
  if (v.phase === 'show' && v.result?.winners.length) {
    const w = v.result.winners, me = w.find((x) => x.i === v.you);
    return <div class="pot res" aria-live="polite"><span class="lab">{w.length > 1 ? (me ? 'Ваша доля банка' : 'Банк делят') : me ? 'Банк ваш' : 'Банк забирает'}</span><strong class={`${me ? 'mine' : ''} ${!me && w.length > 1 ? 'sm' : ''}`}>{me ? `+${fmt(me.amount)}` : w.length > 2 ? `${w[0].name} и ещё ${w.length - 1}` : w.map((x) => x.name).join(' и ')}</strong><small>{v.result.kind === 'fold' ? 'Остальные спасовали' : me?.combo || w[0].combo}</small></div>;
  }
  if (v.phase === 'idle') return <div class="pot"><span class="lab">Стол открыт</span><strong class="sm">Ждём игроков</strong></div>;
  return <div class="pot"><span class="lab">Банк</span><strong key={v.pot}>{fmt(v.pot)}</strong>{v.rule && v.boards[0].length > 0 && <button type="button" class="rule-tag" onClick={() => toast(v.rule.text)}>{v.rule.name}{v.rule.trump !== undefined && <Suit s={v.rule.trump} size={13} />}</button>}</div>;
}

function Actions({ v, me }) {
  const L = v.legal, [raise, setRaise] = useState(false), [to, setTo] = useState(0), [pre, setPre] = useState(false), [busy, setBusy] = useState(false);
  const turnKey = `${v.hand}|${v.phase}|${v.pot}|${v.turn}`;
  useEffect(() => { setBusy(false); setRaise(false); if (L) { setTo(L.minTo); if (pre) { setPre(false); act(L.toCall ? 'fold' : 'check'); } } }, [turnKey]);
  useEffect(() => { setPre(false); }, [v.hand]);
  const act = (a, t) => { setBusy(true); setRaise(false); run('act', { a, to: t, hand: v.hand }, null); setTimeout(() => setBusy(false), 1200); };
  const potTo = (k) => L && Math.max(L.minTo, Math.min(L.maxTo, Math.round((v.seats.reduce((m, s) => Math.max(m, s?.bet || 0), 0) + (v.pot + L.toCall) * k) / v.sb) * v.sb));
  useEffect(() => {
    if (!L) return;
    const k = (e) => { if (S.sheet || /INPUT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') return; if (e.code === 'KeyF' && L.toCall) act('fold'); if (e.code === 'KeyC') act(L.toCall ? 'call' : 'check'); if (e.code === 'KeyR' && L.canRaise) { if (raise || S.layout === 'desk') act('raise', to); else setRaise(true); } };
    addEventListener('keydown', k); return () => removeEventListener('keydown', k);
  });
  if (!me) return null;
  if (!me.stack && !me.inHand || (!me.stack && v.phase === 'show' && !v.tour)) return <div class="acts two"><button type="button" class="btn" onClick={() => run('leave')}>Встать</button><button type="button" class="btn ink" onClick={() => run('rebuy')}>Докупиться за {fmt(v.buy)}</button></div>;
  if (me.away) return <div class="acts one"><button type="button" class="btn ink" onClick={() => run('back')}>Вернуться в игру</button></div>;
  if (v.phase === 'swap') return v.swap ? <SwapActs v={v} /> : <div class="acts idle"><p>Ждём, пока поменяются остальные</p></div>;
  if (!L) {
    const wait = me.inHand && !me.folded && !me.allin && v.phase !== 'show' && v.turn >= 0;
    return <div class="acts idle">{wait ? <button type="button" class={`btn pre ${pre ? 'on' : ''}`} aria-pressed={pre} onClick={() => setPre(!pre)}>Чек или пас, когда дойдёт ход</button> : <p>{v.phase === 'idle' ? '' : me.allin && !me.folded && v.phase !== 'show' ? 'Вы в олл-ине' : !me.inHand ? 'Вы войдёте со следующей раздачи' : me.folded && v.phase !== 'show' ? 'Вы спасовали' : ''}</p>}</div>;
  }
  const isBet = !v.seats.some((s) => s?.bet > 0), all = to >= L.maxTo, desk = S.layout === 'desk';
  const word = all ? 'Олл-ин' : isBet ? 'Ставка' : 'Рейз до';
  const picker = L.canRaise && <div class="raise">
    <div class="presets">{[['½ банка', 0.5], ['¾ банка', 0.75], ['Банк', 1]].map(([t, k]) => <button type="button" class={to === potTo(k) ? 'on' : ''} onClick={() => setTo(potTo(k))}>{t}</button>)}<button type="button" class={all ? 'on' : ''} onClick={() => setTo(L.maxTo)}>Олл-ин</button></div>
    <input type="range" aria-label="Размер ставки" min={L.minTo} max={L.maxTo} step={v.sb} value={to} onInput={(e) => { const x = +e.target.value; setTo(x + v.sb > L.maxTo ? L.maxTo : Math.max(L.minTo, x)); }} />
  </div>;
  return <div class={`acts turn ${raise ? 'raising' : ''}`}>
    <Timer v={v} />
    {(raise || desk) && picker}
    <div class="btns">
      {raise && !desk ? <button type="button" class="btn" onClick={() => setRaise(false)}>Назад</button> : <button type="button" class="btn" disabled={busy || !L.toCall} onClick={() => act('fold')}>Пас</button>}
      {!(raise && !desk) && <button type="button" class="btn" disabled={busy} onClick={() => act(L.toCall ? 'call' : 'check')}>{L.toCall ? <>{L.toCall >= me.stack ? 'Олл-ин' : 'Колл'} <b>{fmt(L.toCall)}</b></> : 'Чек'}</button>}
      {L.canRaise && (raise || desk ? <button type="button" class="btn ink" disabled={busy} onClick={() => act('raise', to)}>{word} <b>{fmt(to)}</b></button> : <button type="button" class="btn ink" disabled={busy} onClick={() => (L.minTo >= L.maxTo ? act('raise', L.maxTo) : setRaise(true))}>{L.minTo >= L.maxTo ? 'Олл-ин' : isBet ? 'Ставка' : 'Рейз'}</button>)}
    </div>
  </div>;
}
function SwapActs({ v }) {
  const n = S.picked?.length || 0;
  return <div class="acts turn"><Timer v={{ ...v, turn: 99 }} /><p class="tip">Нажмите на карты, которые хотите поменять</p><div class="btns"><button type="button" class="btn" onClick={() => { set({ picked: [] }); run('swap', { idx: [] }); }}>Оставить</button><button type="button" class="btn ink" disabled={!n} onClick={() => { run('swap', { idx: S.picked }); set({ picked: [] }); }}>Поменять {n > 1 ? 'обе' : 'одну'}</button></div></div>;
}

export function Phrases({ onPick }) { return <div class="phrases">{['Хорошая игра', 'Блефуешь?', 'Не верю', 'Повезло', 'Думай быстрее', 'Спасибо'].map((t) => <button type="button" onClick={() => { run('chat', { text: t }); onPick?.(); }}>{t}</button>)}</div>; }
export function ChatBox({ log }) {
  const s = useS(), [text, setText] = useState('');
  return <div class="chatbox">
    {log && <div class="log" aria-label="Ход раздачи">{(s.table?.log || []).slice().reverse().map((l, i, a) => <p key={a.length - i} class={l.kind}>{l.text}</p>)}</div>}
    <div class="msgs">{s.chat.length ? s.chat.slice().reverse().map((m) => <p key={m.ts + m.from}><b>{m.name}</b> {m.text}</p>) : <p class="mut">Пока тихо. Напишите первым.</p>}</div>
    <Phrases />
    <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) run('chat', { text }); setText(''); }}><input aria-label="Сообщение за столом" placeholder="Сообщение" maxLength={140} value={text} onInput={(e) => setText(e.target.value)} /><button class="btn sm" type="submit">Отправить</button></form>
  </div>;
}
export const copy = (code) => { const ok = () => toast(`Код ${code} скопирован`); try { navigator.clipboard.writeText(code).then(ok, () => toast(`Код: ${code}`)); } catch { toast(`Код: ${code}`); } };

export function TableScreen() {
  const s = useS(), v = s.table, me = v.you >= 0 ? v.seats[v.you] : null, picked = s.picked || [];
  useEffect(() => { if (picked.length) set({ picked: [] }); }, [v.hand, v.swap]);
  const n = v.seats.length, others = Array.from({ length: n - 1 }, (_, k) => v.seats[(v.you + 1 + k) % n]).filter(Boolean), t = v.tour;
  const [now, tick] = useState(0); useEffect(() => { if (!t) return; const i = setInterval(() => tick((x) => x + 1), 1000); return () => clearInterval(i); }, [!!t]);
  const left = t && Math.max(0, Math.round((t.nextIn - (performance.now() - v.at)) / 1000));
  return <main class={`tbl ${v.phase} ${others.length < 2 ? 'few' : ''}`}>
    <header class="thead">
      <button type="button" class="ic" aria-label="Выйти из-за стола" onClick={() => (t || (me?.inHand && !me.folded && v.phase !== 'show' && v.phase !== 'idle') ? open('exit') : run('leave'))}><ArrowLeft size={22} /></button>
      <div class="tinfo"><h1>{t ? t.name : v.modeName}</h1><small>{t ? `${t.rank} из ${t.left} · блайнды ${fmt(v.sb)}/${fmt(v.bb)} · ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : `блайнды ${fmt(v.sb)}/${fmt(v.bb)}`}</small></div>
      {v.code && <button type="button" class="code" onClick={() => open('invite')} aria-label={`Код стола ${v.code}, пригласить`}><Copy size={14} />{v.code}</button>}
      <button type="button" class="ic" aria-label="Правила и комбинации" onClick={() => open('help')}><CircleHelp size={21} /></button>
      <button type="button" class="ic chatbtn" aria-label="Чат" onClick={() => { set({ unreadChat: 0 }); open('chat'); }}><MessageCircle size={21} />{s.unreadChat > 0 && <i class="dot" />}</button>
    </header>
    <section class="ledger" aria-label="Соперники">{others.map((x) => <Seat key={x.id || x.bot + x.i} s={x} v={v} />)}</section>
    <section class="mid"><Pot v={v} /><Board v={v} /></section>
    {me && <section class={`mine ${v.turn === v.you ? 'turn' : ''} ${me.folded && me.inHand ? 'out' : ''} h${v.hole}`} aria-label="Ваши карты">
      <div class="hand">{me.cards.map((c, i) => { const card = <Card key={`${v.hand}-${i}-${c}`} c={c} k="lg" back={me.back} i={i} wild={v.rule?.wild} dim={me.best && !me.best.includes(c)} hit={me.win > 0 && me.best?.includes(c)} note={c < 0 ? 'видят все, кроме вас' : ''} />; return v.swap ? <button type="button" class={`pick ${picked.includes(i) ? 'on' : ''}`} aria-pressed={picked.includes(i)} aria-label={`Карта ${i + 1}: поменять`} onClick={() => set({ picked: picked.includes(i) ? picked.filter((x) => x !== i) : [...picked, i] })}>{card}</button> : card; })}</div>
      <div class="self"><p class="hint">{s.me.prefs.hint === false && v.phase !== 'show' ? '' : me.combo || v.hint}</p><strong class="stack">{fmt(me.stack)}</strong><small>{me.bet > 0 ? `ставка ${fmt(me.bet)}` : me.last && me.last !== 'fold' ? LAST[me.last] : 'ваши фишки'}{v.button === v.you && <i class="d" title="Дилер">D</i>}</small></div>
    </section>}
    <section class="foot"><Actions v={v} me={me} /></section>
    <aside class="side"><ChatBox log /></aside>
  </main>;
}
