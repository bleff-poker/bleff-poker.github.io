import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { EyeOff, Smile, Sparkle, Hash, UserPlus, Check, Timer, SpadeLine, ChevronLeft, ChevronRight, Copy, Pencil, Sun, Moon, SunMoon, Sound, Bulb, Palette, Key, Swap, LogOut, Hand, Vibrate, Lock, User, ArrowUp, X, Bot, Plus, PlusS, Chat, Gift, UserMinus, Flash, Apple, Art } from './icons.jsx';
import { useS, useData, useShown, S, set, run, call, fmt, toast, plural, sync, party, away, LOCAL } from './store.js';
import { still, foldFx } from './fx.js';
import { canVibrate, apple } from './hap.js';
import { beep } from './sound.js';
import { Rk, TablePick, tableOf, RoomPic, roomOf, Slide, affordable, Ava, AVAS, Hero, duelOf, Ring, Bar, Card, Coin, Count, Done, Fan, Li, Num, Row, RuleTile, Seg, Sheet, PCard, Pic, Plus2, REACT, Emo, myReacts, LIMIT, Stakes, Sum, Switch, Logo, open, close, short, useDrag } from './ui.jsx';
import { ChatBox, copy } from './table.jsx';
import { Art as ModeArt, DECK, Goofy, MODE, ModeFace, Sealed, Variant, lastMode, modeName, Crew, nick, pickMode } from './modes.jsx';
import { Best, Form, PotW, RunW, Spades, Ten, W, WinW } from './widgets.jsx';
import { LEVELS, SPEEDS, STACKS, minutes, prizesOf } from '../../server/plan.js';

const Img = ({ n, class: k = '' }) => <img class={`im ${k}`} src={`./img/${n}.webp`} alt="" draggable={false} decoding="sync" />;
// Картинки для окон берём заранее, чтобы окно открывалось сразу целым
setTimeout(() => ['chip-4', ...Array.from({ length: AVAS }, (_, i) => `a-${i}-0`), 'face-l', 'face-r', 'peek'].forEach((n) => { new Image().src = `./img/${n}.webp`; }), 1500);

const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function Left({ c }) { const box = useShown(), [, t] = useState(0); useEffect(() => { const i = setInterval(() => box.on && t((x) => x + 1), 1000); return () => clearInterval(i); }, []); return <>{clock(c.startIn - (performance.now() - S.toursAt))}</>; }
const won = (r) => { party(); toast(`+${fmt(r.got)}`, 'coin'); };
const daily = () => run('daily', {}, won), refill = () => run('refill', {}, won);

const QI = { hands: 'clipboard_task', wins: 'trophy', bluff: 'savings', silly: 'puzzle_piece', combo: 'arrow_trending_lines', tour: 'reward', big: 'coin_multiple' };
// Награда показана тем, за что её дают: фишками, кубком или самой комбинацией
const MEDAL = { first: 'chip-0', h100: 'chip-1', h1000: 'chip-3', bluff25: [-1, -1], full: [44, 45, 20], quads: [48, 49, 50, 51], sf: [36, 40, 44], rules: ['?', '?', '?'], twin: 'cup-1', twin5: 'band', gift: 'chip-4', rich: 'chip-5' };
const Medal = ({ id, s = 64 }) => { const m = MEDAL[id] || 'chip-0'; return <span class="medal" style={{ '--s': `${s}px`, '--w': `${(s * (m.length > 3 ? 1.2 : 0.95)) / (1 + 0.45 * (m.length - 1))}px` }} aria-hidden="true">{Array.isArray(m) ? m.map((c, i) => <Card key={i} c={c} />) : <Img n={m} />}</span>; };

// ---------- Играть ----------
// Нажали на режим и сели за стол
// На телефоне режимы листаются по одному, на большом экране лежат рядом. Первым открывается тот, в который играли последним
// Шут подсматривает из-за края и зовёт к себе, пока «Дурацкий» ни разу не открывали. Потом заглядывает раз за визит
const MET = 'bleff-jester'; let peeked = 0;
function Peek({ go }) {
  const [on, setOn] = useState(false), box = useRef();
  useEffect(() => {
    let met; try { met = localStorage.getItem(MET); } catch { /* не запомнили */ }
    if (met && peeked) return; let t;
    const show = () => { if (S.sheet || document.hidden) { t = setTimeout(show, 4000); return; } peeked++; setOn(true); t = setTimeout(hide, 5200); }, hide = () => { setOn(false); if (!met) t = setTimeout(show, 16000); };
    t = setTimeout(show, peeked ? 6000 : 1700); return () => clearTimeout(t);
  }, []);
  return <div class={`peek ${on ? 'on' : ''}`} ref={box}><button type="button" tabIndex={on ? 0 : -1} aria-hidden={!on} aria-label="Показать Дурацкий режим" onClick={() => { setOn(false); beep('bell'); go(); }}><i>Псс, сюда</i><Img n="peek" /></button></div>;
}
function Deck() {
  const el = useRef(), [at, setAt] = useState(lastMode), flat = () => el.current.scrollWidth <= el.current.clientWidth + 2;
  const stepOf = () => el.current.children[1].offsetLeft - el.current.children[0].offsetLeft;
  // Картинка внутри карточки чуть отстаёт от пальца: у карточки появляется глубина
  const draw = () => { const d = el.current; if (!d) return; const max = d.scrollWidth - d.clientWidth, x = d.scrollLeft, w = stepOf(); setAt(max > 2 && x > max - 4 ? DECK.length - 1 : max > 2 ? Math.min(DECK.length - 1, Math.round(x / w)) : 0); [...d.children].forEach((c, i) => c.style.setProperty('--p', max > 2 ? Math.max(-1, Math.min(1, (Math.min(i * w, max) - x) / w)).toFixed(3) : 0)); };
  const go = (i, how = 'smooth') => el.current.scrollTo({ left: Math.max(0, Math.min(DECK.length - 1, i)) * stepOf(), behavior: how });
  // Мышь тянет карточки так же, как палец. Отпустили: доезжаем до соседней в ту сторону, куда тянули
  useDrag(el, (from, free) => {
    const d = el.current, w = stepOf(), max = d.scrollWidth - d.clientWidth, x = d.scrollLeft, dx = x - from, k = Math.round(from / w), n = Math.abs(dx) > 40 ? Math.max(Math.abs(Math.round(dx / w)), 1) * Math.sign(dx) : 0;
    const to = Math.max(0, Math.min(max, (from >= max - 4 && n < 0 ? DECK.length - 1 + n : k + n) * w)), t0 = performance.now();
    const step = (t) => { if (el.current !== d) return; const p = Math.min(1, Math.max(0, (t - t0) / 320)); d.scrollLeft = x + (to - x) * (1 - (1 - p) ** 3); if (p < 1) requestAnimationFrame(step); else free(); }; requestAnimationFrame(step);
  });
  useLayoutEffect(() => { if (!flat()) go(lastMode(), 'instant'); draw(); const o = new ResizeObserver(draw); o.observe(el.current); return () => o.disconnect(); }, []);
  return <section class="modes" aria-label="Режимы"><div class="deck" ref={el} onScroll={draw}>{DECK.map((id, i) => <button type="button" key={id} data-m={id} class="mode" onClick={() => (i !== at && !flat() ? go(i) : pickMode(id))} aria-label={`Играть: ${modeName(id)}`}><ModeFace id={id} /><span class="mgo" aria-hidden="true">Играть</span></button>)}</div>
    {at === 0 && <Peek go={() => go(1)} />}
    <div class="mdots"><button type="button" class="marr" aria-label="Предыдущий режим" disabled={at === 0} onClick={() => go(at - 1)}><ChevronLeft size={20} /></button>{DECK.map((id, i) => <button type="button" key={id} aria-label={nick(modeName(id))} aria-current={i === at || undefined} onClick={() => go(i)}><i /></button>)}<button type="button" class="marr" aria-label="Следующий режим" disabled={at === DECK.length - 1} onClick={() => go(at + 1)}><ChevronRight size={20} /></button></div></section>;
}
// Два маленьких окна: загадка на сегодня и правило, с которого сегодня начинаются «Дурацкие» столы
const Today = () => { const { guess: g, ruleDay: r } = S.me, done = g.win !== undefined, R = S.info.rules.find((x) => x.id === r); return <section class="today">
  <button type="button" class="tdy gs" onClick={() => open('riddle')}><span class="duoh" aria-hidden="true">{g.hands.map((h, i) => <span key={i} class={done && g.win !== i ? 'off' : ''}>{h.map((c) => <Card key={c} c={c} />)}</span>)}</span><b>Кто победил?</b><small>{!done ? <>Угадайте, <em>+{fmt(g.prize)}</em></> : g.pick === g.win ? 'Верно. Завтра новая' : 'Мимо. Завтра новая'}</small></button>
  <button type="button" class="tdy rl" onClick={() => open('ruleday')}><RuleTile id={r} s={86} /><b>{R.name}</b><small>Дурацкое правило</small></button></section>; };
const Cup = () => { const f = S.tours?.free, my = S.me.tour; if (!f) return null; return <section class="cupd"><button type="button" class="cm" onClick={() => set({ tab: 'tours', dir: '' })} aria-label="Открыть турниры"><Img n="cup-1" /><span class="lt"><small>Бесплатный турнир</small><b>{fmt(f.fund)} фишек</b><small class="tm">{f.in ? 'Ваш старт' : 'Старт'} через <Left c={f} /></small></span></button>{f.in ? <button type="button" class="btn sm" onClick={() => run('tourLeave')}>Отменить</button> : <button type="button" class="btn sm wh" disabled={!!my} onClick={() => run('tourJoin', { id: f.id })}>Участвую</button>}</section>; };
// ---------- Рейтинг недели ----------
const award = () => run('award', {}, won);
const Face1 = ({ p, s }) => <Ava ava={p.ava} bot={p.bot} s={s} />, who = (p) => open('player', p.bot ? { bot: p.bot } : { id: p.id, f: p });
const togo = (ms) => { const h = Math.max(1, Math.ceil(ms / 3600e3)), d = Math.floor(h / 24); return d ? `${d} ${plural(d, 'день', 'дня', 'дней')}${h % 24 ? ` ${h % 24} ч` : ''}` : `${h} ч`; };
const RateCard = () => { const s = useS(), t = useData('top:all:xp', 'top', { scope: 'all', by: 'xp' }, s.me.xp), A = s.me.awards; if (!t) return null; return <section class="ratec"><button type="button" class="cm" onClick={() => open('rating')}><span class="r3" aria-hidden="true">{t.list.slice(0, 3).map((p) => <Face1 key={p.key} p={p} s={40} />)}</span><span class="lt"><b>Рейтинг недели</b><small>{A.length ? `Вы заняли ${A[0].place} место` : t.mine ? `Вы на ${t.mine.place} месте` : `За первое место ${fmt(t.prize[0])}`}</small></span></button>{A.length ? <button type="button" class="btn pri sm" onClick={award}>+{fmt(A.reduce((a, x) => a + x.sum, 0))}</button> : <ChevronRight size={20} />}</section>; };
function Rating() {
  const s = useS(), B = s.info.boards, [by, setBy] = useState(s.sheet?.by || 'xp'), [scope, setScope] = useState(s.sheet?.scope || 'all'), t = useData(`top:${scope}:${by}`, 'top', { scope, by }, s.me.xp), bar = useRef(), A = s.me.awards;
  useDrag(bar); const to = (id, e) => { setBy(id); const b = e.currentTarget, w = bar.current; w.scrollTo({ left: b.offsetLeft - (w.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' }); };
  const all = scope === 'all', top3 = t?.list.slice(0, 3) || [], rest = t?.list.slice(3) || [], me = t?.mine, sum = A.reduce((a, x) => a + x.sum, 0), val = (n) => <span class="num">{n < 0 ? '−' : ''}{fmt(Math.abs(n))}</span>;
  const foot = me ? <div class="rme"><span class="pos">{me.place}</span><Face1 p={me} s={40} /><span class="lt"><b>Вы</b><small>{t.next > 0 ? `До ${me.place - 1} места ${fmt(t.next)}` : me.place === 1 ? 'Вы на первом месте' : 'Рядом со следующим местом'}</small></span>{val(me.n)}</div> : <button type="button" class="btn pri big" onClick={() => { close(); set({ tab: 'play' }); }}>Попасть в рейтинг</button>;
  return <Sheet title="Рейтинг недели" tall cta={t && foot}><div class="rating">
    {A.length > 0 && <section class="rwin"><Img n={`cup-${Math.min(3, A[0].place)}`} /><span class="lt"><b>Итоги прошлой недели</b><small>{A.map((x) => `${B.find((b) => b.id === x.by)?.name}: ${x.place} место`).join(', ')}</small></span><button type="button" class="btn sm wh" onClick={award}>+{fmt(sum)}</button></section>}
    <div class="chips" ref={bar} role="tablist" aria-label="Вид рейтинга">{B.map((b) => <button type="button" role="tab" key={b.id} aria-selected={b.id === by} onClick={(e) => to(b.id, e)}>{b.name}</button>)}</div>
    <p class="rsub">{B.find((b) => b.id === by).text}{t && <span>Итоги через {togo(t.endsIn)}</span>}</p>
    {s.friends.list.length > 0 && <Seg label="Кого показать" value={scope} onChange={setScope} options={[['all', 'Все'], ['friends', 'Друзья']]} />}
    {top3.length > 0 && <ol class="pod">{[1, 0, 2].filter((i) => top3[i]).map((i) => { const p = top3[i]; return <li key={p.key} data-p={i + 1}><button type="button" onClick={() => who(p)}><span class="pa"><Face1 p={p} s={i ? 64 : 84} /><Img n={`cup-${i + 1}`} /></span><b>{p.me ? 'Вы' : p.name}</b>{p.bot && <small>Бот</small>}{val(p.n)}{all && p.prize > 0 && <em><Coin s={14} />{fmt(p.prize)}</em>}</button></li>; })}</ol>}
    <div class="list">{rest.map((p) => <button type="button" key={p.key} class={`li ${p.me ? 'me' : ''}`} onClick={() => who(p)}><span class="pos">{p.place}</span><Face1 p={p} s={40} /><span class="lt"><b>{p.me ? 'Вы' : p.name}</b>{p.bot && <small>Бот</small>}</span><span class="rv">{val(p.n)}{all && p.prize > 0 && <em><Coin s={14} />{fmt(p.prize)}</em>}</span></button>)}</div>
    {t && !t.list.length && <p class="mut center">На этой неделе ещё никто не играл</p>}</div></Sheet>;
}
function Riddle() {
  const g = useS().me.guess, done = g.win !== undefined, [busy, setBusy] = useState(false), lit = done ? g.five[g.win] : [];
  const pick = (i) => { if (done || busy) return; setBusy(true); beep('lift'); call('guess', { pick: i }).then((r) => { if (r.got) { won(r); beep('win'); } }, () => {}).finally(() => setBusy(false)); };
  const C = ({ c }) => <Card c={c} hit={lit.includes(c)} dim={done && !lit.includes(c)} />;
  return <Sheet title="Кто победил?" cta={done ? <button type="button" class="btn pri big" onClick={() => open('sit', { id: 'classic' })}>Играть</button> : <p class="rdn">{busy ? ' ' : <span>Выберите руку, приз <b>+{fmt(g.prize)}</b></span>}</p>}>
    <div class={`riddle ${done ? 'done' : ''}`}><div class="rb" aria-label="Общие карты">{g.board.map((c) => <C key={c} c={c} />)}</div>
      <div class="rh">{g.hands.map((h, i) => <button type="button" key={i} disabled={done} onClick={() => pick(i)} class={done ? (i === g.win ? 'w' : 'l') : ''} aria-label={`Рука ${i + 1}`}><span>{h.map((c) => <C key={c} c={c} />)}</span>{done && <><b>{g.names[i]}</b><small>{i === g.pick ? (i === g.win ? 'Вы угадали' : 'Ваш ответ') : i === g.win ? 'Победила' : ' '}</small></>}</button>)}</div></div></Sheet>;
}
const RuleDay = () => { const s = useS(), r = s.info.rules.find((x) => x.id === s.me.ruleDay); return <Sheet title="Правило дня" m="silly" cta={<div class="duo2"><button type="button" class="btn big" onClick={() => open('rules', { back: { k: 'ruleday' } })}>Все правила</button><button type="button" class="btn pri big" onClick={() => { set({ mode: 'silly' }); open('sit', { id: 'silly' }); }}>Играть</button></div>}><div class="pages"><div class="pg rday"><Face pic={r.id} silly s={150} /><h3>{r.name}</h3><p>{r.text}</p></div></div></Sheet>; };
export function Play() {
  const me = useS().me, V = Variant();
  return <div class="page play">
    {V ? <V /> : <Deck />}
    <div class="aside">
      {me.refill.ok && <section class="promo"><Art n="coin_multiple" s={36} /><span class="lt"><b>Фишки кончились</b><small>2 000 каждый час</small></span><button type="button" class="btn pri sm" disabled={me.refill.inMs > 0} onClick={refill}>{me.refill.inMs > 0 ? `${Math.ceil(me.refill.inMs / 60000)} мин` : 'Взять'}</button></section>}
      {me.daily.ready && <section class="promo"><Art n="gift" s={36} /><span class="lt"><b>Бонус дня</b><Days /></span><button type="button" class="btn pri sm" onClick={daily}>+{fmt(me.daily.list[me.daily.streak % 7])}</button></section>}
      <Today />
      <Cup />
      <RateCard />
      <Quests />
    </div>
  </div>;
}
// Правила листаются по одному: крупная картинка, название и одна фраза. Внизу все страницы значками
const COINS = 'chip-2';
const HOW = {
  classic: [['Две ваши', [48, 45], 'Их видите только вы.'], ['Пять общих', [36, 33, 30, 8, 3], 'Лежат на столе для всех. Открываются по очереди: три, одна и ещё одна.'], ['Ставки', COINS, 'После каждых новых карт: уравнять, поднять или сбросить.'], ['Кто старше', 0]],
  short: [['Без мелких карт', [16, 21], 'В колоде 36 карт, самая младшая шестёрка.'], ['Флеш старше', [49, 37, 29, 25, 17], 'Собрать его труднее, поэтому он бьёт фулл-хаус.'], ['Стрит с тузом', [48, 17, 22, 27, 28], 'Туз встаёт и перед шестёркой.'], ['Кто старше', 0]],
};
const Face = ({ pic, silly, s: z }) => <span class={`fp ${Array.isArray(pic) ? `n${pic.length}` : ''}`}>{Array.isArray(pic) ? pic.map((c) => <Card key={c} c={c} />) : silly ? <RuleTile id={pic} s={z} /> : <Img n={pic} />}</span>;
function Pages({ list, start = 0, silly, won = [], combos }) {
  const [at, setAt] = useState(Math.max(0, start)), p = useRef(null), dir = useRef(0), [t, pic, text] = list[at];
  const go = (n) => { const k = (n + list.length) % list.length; dir.current = n > at ? 1 : -1; setAt(k); };
  const up = (e) => { const q = p.current; p.current = null; if (!q) return; const dx = e.clientX - q.x; if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(e.clientY - q.y)) go(at + (dx < 0 ? 1 : -1)); };
  useEffect(() => { const k = (e) => { if (e.key === 'ArrowRight') go(at + 1); if (e.key === 'ArrowLeft') go(at - 1); }; addEventListener('keydown', k); return () => removeEventListener('keydown', k); });
  return <div class={`pages ${silly ? 'p21' : 'p4'}`}>
    <div class="pstage" onPointerDown={(e) => { p.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={up} onPointerCancel={() => { p.current = null; }} aria-live="polite">
      <div class="pg" key={at} style={{ '--from': `${dir.current * 34}px` }}>{pic ? <><Face pic={pic} silly={silly} s={124} /><h3>{t}</h3><p>{text}</p></> : combos}</div></div>
    <div class="dots" role="tablist" aria-label="Все правила">{list.map(([n, c], i) => <button type="button" role="tab" key={n} aria-selected={i === at} aria-label={n} onClick={() => { dir.current = i > at ? 1 : -1; setAt(i); }}><Face pic={c || [48, 44, 40, 36, 32]} silly={silly} s={36} />{won.includes(c) && <i class="ok"><Check size={11} /></i>}</button>)}</div>
  </div>;
}
// Режим уже выбран, осталось решить, с чем садиться за стол. Окно целиком в цвете режима
function Sit({ id }) {
  const s = useS(), me = s.me, { stakes, modes } = s.info, [busy, setBusy] = useState(false), stake = affordable(stakes, s.stake, me.chips, (x) => x.buy), sum = stakes[stake].buy, wait = me.refill.inMs, name = modes[id].name;
  const go = () => { setBusy(true); call('quick', { mode: id, stake }).then(close, () => {}).finally(() => setBusy(false)); };
  const main = me.chips >= sum ? <button type="button" class="btn pri big" disabled={busy} onClick={go}>Играть</button> : me.refill.ok && !(wait > 0) ? <button type="button" class="btn pri big" onClick={refill}>Взять 2 000 фишек</button> : <button type="button" class="btn big" disabled>{wait > 0 ? `Фишки через ${Math.ceil(wait / 60000)} мин` : 'Не хватает фишек'}</button>;
  return <Sheet title={name} m={id} bare cta={<div class="duo2"><button type="button" class="btn big" onClick={() => open(id === 'silly' ? 'rules' : 'help', { back: { k: 'sit', id }, mode: id })}>Правила</button>{main}</div>}>
    <div class="sit"><div class="sith"><h2>{id === 'silly' ? <Goofy t={name} /> : nick(name)}</h2><Pic id={id} /></div>
      <Stakes value={s.stake} onChange={(v) => set({ stake: v })} list={stakes} chips={me.chips} buy={(x) => x.buy} /></div></Sheet>;
}
const Days = () => { const d = S.me.daily, k = d.streak % 7; return <span class="days" aria-label={`День ${k + 1} из 7`}>{d.list.map((_, i) => <i class={i < k ? 'was' : i === k && d.ready ? 'now' : ''} />)}</span>; };
const Quests = () => <section class="grp"><h2>Задания</h2><div class="list">{S.me.quests.map((q) => { const ok = q.n >= q.need; return <div class="li quest" key={q.id}><Art n={QI[q.id] || 'star'} /><span class="lt"><b>{q.text}</b><span class="prog"><Bar v={q.n} n={q.need} /><small>{Math.min(q.n, q.need)} из {q.need}</small></span></span>{q.got ? <Done t="" /> : ok ? <button type="button" class="btn pri sm" onClick={() => run('quest', { id: q.id }, won)}>+{fmt(q.prize)}</button> : <Sum v={q.prize} sign />}</div>; })}</div></section>;

// ---------- Магазин ----------
// Сколько раз с этим набором можно сесть за стол: понятнее, чем голая сумма
const Week = () => { const d = useS().me.daily, k = d.streak % 7; return <><div class="week">{d.list.map((p, i) => <span key={i} class={i < k ? 'was' : i === k ? (d.ready ? 'now' : 'next') : ''}><i>{i < k ? <Check size={18} /> : i === 6 ? <Gift size={20} /> : i + 1}</i><b>{short(p)}</b></span>)}</div>{d.ready ? <button type="button" class="btn pri" onClick={daily}>Забрать {fmt(d.list[k])}</button> : <p class="mut">Завтра будет {fmt(d.list[k])}</p>}</>; };
const Refill = () => { const f = useS().me.refill; return <Li pic={<Img n="chip-1" class="i36" />} title="Помощь" sub={f.ok ? '2 000 фишек раз в час' : 'Если останется меньше 1 000 фишек'} end={f.ok ? <button type="button" class="btn pri sm" disabled={f.inMs > 0} onClick={refill}>{f.inMs > 0 ? `${Math.ceil(f.inMs / 60000)} мин` : 'Взять'}</button> : '2 000'} />; };
// Чем дороже набор, тем больше фишек на картинке и тем крупнее она сама
const PACK = ['chip-6', 'chip-1', 'chip-2', 'chip-3', 'chip-5', 'chip-9', 'chip-10', 'chip-11'], GROW = [0.58, 0.64, 0.74, 0.84, 0.86, 0.94, 1, 1];
const Packs = () => { const P = S.info.packs; return <div class="packs">{P.map((p, i) => <button type="button" key={p.id} onClick={() => open('pack', { id: p.id })} aria-label={`Набор ${fmt(p.chips)} фишек, ${fmt(p.rub)} рублей`}><span class="pk" style={{ '--z': GROW[i] || 1 }}><Img n={PACK[i] || 'chip-5'} /></span><b>{fmt(p.chips)}</b><small>{enough(p.chips)}</small><span class="price">{fmt(p.rub)} ₽</span></button>)}</div>; };
const enough = (n) => { const L = S.info.stakes.filter((x) => n >= x.buy * 4), x = L.at(-1), k = Math.floor(n / x.buy); return `${k} ${plural(k, 'стол', 'стола', 'столов')} ${fmt(x.sb)}/${fmt(x.bb)}`; };
const till = (t) => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
// Веер особых рубашек: ими подписка и показывает себя
const Trio = ({ k = 'md' }) => <span class="ptrio" aria-hidden="true">{['medusa', 'mono', 'bleff'].map((b) => <Card key={b} c={-1} back={b} k={k} />)}</span>;
const PlusCard = () => { const me = useS().me, P = S.info.plus; return <button type="button" class="plusc" onClick={() => open('plus')}><span class="pt"><b class="pw">BLEFF <i>Plus</i></b><small>{me.plus ? `Действует до ${till(me.plus)}` : 'Рубашка с вашей буквой и двойной опыт'}</small><em>{me.plus ? 'Открыть' : me.trialUsed ? `${P.rub} ₽ за ${P.days} дней` : `${P.trial} дней бесплатно`}</em></span><Trio /></button>; };
function PlusSheet() {
  const s = useS(), me = s.me, P = s.info.plus, F = s.info.tourFree;
  const rows = [['Опыт за игру', '×1', '×2'], ['Бонус на 7-й день', fmt(7000), fmt(14000)], ['Подарки друзьям в день', fmt(20000), fmt(P.gift)], ['Свои турниры в день', F.perDay, 'Без лимита'], ['Игроков в турнире', F.size, 18]];
  return <Sheet title="BLEFF Plus" m="plus" bare cta={me.plus ? <button type="button" class="btn big" onClick={close}>Действует до {till(me.plus)}</button> : !me.trialUsed ? <button type="button" class="btn pri big" onClick={() => run('trial', {}, () => { party(); toast('BLEFF Plus включён', 'good'); close(); })}>Попробовать {P.trial} дней бесплатно</button> : s.info.pay ? <button type="button" class="btn pri big" onClick={() => away('pay', { id: 'plus' })}>Оформить за {P.rub} ₽</button> : <NoPay />}>
    <div class="plusp">
      <div class="phero"><Trio k="xl" /><h2 class="pw">BLEFF <i>Plus</i></h2><p>{P.rub} ₽ за {P.days} дней, без автопродления</p></div>
      <section><h3>Только в Plus</h3><div class="pgrid">
        <figure class="pmono"><span class="pbox"><Card c={-1} back="mono" k="lg" /></span><figcaption><b>Именная рубашка</b><small>Буква {me.name.match(/[A-Za-z0-9]/)?.[0].toUpperCase() || 'B'} из вашего имени. Её видят все, кто играет с вами</small></figcaption></figure>
        <figure><span class="pbox"><Card c={45} face="holo" k="lg" /></span><figcaption><b>Голограмма</b><small>Лицо карт</small></figcaption></figure>
        <figure><span class="pbox"><TossDemo id="midas" /></span><figcaption><b>Мидас</b><small>Сброс карт</small></figcaption></figure>
        <figure><span class="pbox"><RoomPic k="gold" /></span><figcaption><b>Атлас</b><small>Тема</small></figcaption></figure>
        <figure><span class="pbox"><span class="covp"><Ava ava={me.ava} s={34} /><b>{me.name}</b></span></span><figcaption><b>Карточка</b><small>Оформление профиля</small></figcaption></figure>
        <figure class="pgold"><span class="pbox"><strong class="gold">{me.name}</strong></span><figcaption><b>Золотое имя</b><small>Видят все за столом</small></figcaption></figure>
      </div><small class="mut">И ещё три рубашки: «Медуза», «Золотая» и BLEFF</small></section>
      <section><table class="ptab"><thead><tr><th /><th>Обычно</th><th>Plus</th></tr></thead><tbody>{rows.map(([t, a, b]) => <tr key={t}><th scope="row">{t}</th><td>{a}</td><td>{b}</td></tr>)}</tbody></table><small class="mut">На карты и шансы подписка не влияет</small></section>
    </div></Sheet>;
}
// ---------- Дуэль ----------
// Три правила лежат закрытыми и открываются по очереди. С каким играть, решает игрок
const DuelPic = ({ id }) => <span class={`drc dr-${id}`} aria-hidden="true">{id === 'face' ? <Img n="c-blank" /> : id === 'open' ? <span class="drp"><Card c={-1} back="plain" /><Card c={48} /></span> : <span class="drx"><b>×2</b><Img n="chip-3" /><Img n="chip-3" /><Img n="chip-3" /><Img n="chip-3" /></span>}</span>;
const RULED = 'bleff-duel', lastRule = () => { try { const r = localStorage.getItem(RULED); return S.info.duels.some((x) => x.id === r) ? r : 'face'; } catch { return 'face'; } };
function Duel() {
  const s = useS(), me = s.me, { stakes, duels } = s.info, [rule, setRule] = useState(lastRule), [busy, setBusy] = useState(false), stake = affordable(stakes, s.stake, me.chips, (x) => x.buy), sum = stakes[stake].buy, wait = me.refill.inMs, seek = me.tour?.kind === 'duel';
  const pick = (id) => { setRule(id); beep('lift'); try { localStorage.setItem(RULED, id); } catch { /* не запомнили */ } };
  const go = () => { setBusy(true); call('duel', { rule, stake }).catch(() => {}).finally(() => setBusy(false)); };
  const main = seek ? <button type="button" class="btn big" onClick={() => run('tourLeave')}>Отменить поиск</button> : me.chips >= sum ? <button type="button" class="btn pri big" disabled={busy} onClick={go}>Играть</button> : me.refill.ok && !(wait > 0) ? <button type="button" class="btn pri big" onClick={refill}>Взять 2 000 фишек</button> : <button type="button" class="btn big" disabled>{wait > 0 ? `Фишки через ${Math.ceil(wait / 60000)} мин` : 'Не хватает фишек'}</button>;
  return <Sheet title="Дуэль" m="duel" bare cta={main}>
    <div class="duelp"><div class="dhero" aria-hidden="true"><Img n="face-l" /><Img n="face-r" /></div><h2>Дуэль</h2><p class="dsub">{seek ? 'Ищем соперника' : 'Один на один, до последней фишки'}</p>
      <div class="drules" role="radiogroup" aria-label="Правило дуэли">{duels.map((d, i) => <button type="button" role="radio" key={d.id} disabled={seek} aria-checked={rule === d.id} style={{ '--i': i }} onClick={() => pick(d.id)}><span class="drf"><span class="drb"><Sealed /></span><DuelPic id={d.id} /></span><b>{d.name}</b></button>)}</div>
      <p class="dtext" key={rule} aria-live="polite">{duels.find((d) => d.id === rule).text}</p>
      {!seek && <Stakes duel value={s.stake} onChange={(v) => set({ stake: v })} list={stakes} chips={me.chips} buy={(x) => x.buy} />}</div></Sheet>;
}
// Итог дуэли показывает, чьё лицо теперь у кого
function DuelEnd({ e }) {
  const s = useS(), done = () => set({ tourEnd: null }), win = e.place === 1, face = e.duel === 'face', f = e.foe, took = win && face && f.ava >= 0;
  useEffect(() => { if (win) party(); }, []);
  const [big, sub] = took ? ['Лицо соперника ваше', 'Носите сутки. Снять можно в профиле'] : win ? ['Победа', e.back ? 'Ваше лицо снова с вами' : `${f.name} без фишек`] : face ? [`${f.name} забирает ваше лицо`, 'Вернётся через сутки или после победы в дуэли'] : [`${f.name} побеждает`, 'Банк уходит сопернику'];
  return <Sheet title="Дуэль" m="duel" bare onClose={done} cta={<div class="pair"><button type="button" class="btn big" onClick={done}>Закрыть</button>{s.me.chips >= e.buy && <button type="button" class="btn pri big" onClick={() => run('duel', { rule: e.duel, stake: e.stake }, (r) => { if (!r.on) set({ tourEnd: null, sheet: { k: 'duel' } }); })}>Ещё дуэль</button>}</div>}>
    <div class={`dend ${win ? 'win' : ''}`}><Hero ava={win ? e.now : face ? -1 : f.ava} />{face && !win && <span class="dwas" aria-hidden="true"><Hero ava={e.was} /></span>}<h2>{big}</h2><p>{sub}</p>{win && <span class="won">+{fmt(e.prize)}</span>}</div></Sheet>;
}
const NoPay = () => <div class="soonb"><button type="button" class="btn big" disabled>Скоро</button><small>Оплата ещё не подключена, деньги не спишутся</small></div>;
export function Shop() {
  const s = useS(), me = s.me;
  return <div class="page shop">
    <PlusCard />
    <section class="grp"><h2>Наборы фишек</h2><Packs /></section>
    <section class="grp free"><h2>Бонус каждый день</h2><Week /><div class="list"><Refill /></div></section>
    {[['toss', 'Сброс карт'], ['back', 'Рубашка карт'], ['face', 'Лицо карт'], ['room', 'Темы']].map(([k, t]) => <section class="grp" key={k}><h2>{t}</h2>{k === 'toss' && <p class="mut lead">Так ваши карты уходят со стола на Fold. Видят все соперники</p>}<div class={`goods g-${k}`}>{Object.entries(s.info.shop).filter(([id]) => id.startsWith(k)).map(([id, it]) => { const own = owns(me, id, it), on = (k === 'room' ? roomOf(me) : me[k]) === id.split(':')[1]; return <button type="button" key={id} aria-pressed={on} onClick={() => pickItem(me, id, it)}><span class="gd">{good(id)}{on && <i class="tick"><Check size={16} /></i>}</span><b>{it.name}</b>{on ? <small>{{ room: 'Выбрана', toss: 'Выбран', back: 'Выбрана', face: 'Выбрано' }[k]}</small> : own ? <small>{{ room: 'Ваша', toss: 'Ваш', back: 'Ваша', face: 'Ваше' }[k]}</small> : it.plus ? <Plus2 /> : <small class="sum"><Coin s={14} />{fmt(it.price)}</small>}</button>; })}</div></section>)}
  </div>;
}
function Pack({ id }) {
  const s = useS(), i = s.info.packs.findIndex((p) => p.id === id), p = s.info.packs[i];
  return <Sheet title="Набор фишек" cta={s.info.pay ? <button type="button" class="btn pri big" onClick={() => away('pay', { id })}>Оплатить {fmt(p.rub)} ₽</button> : <NoPay />}>
    <div class="center packbig"><Img n={PACK[i] || 'chip-5'} /><strong>{fmt(p.chips)}</strong><small class="mut">игровых фишек</small></div>
    <div class="list"><Li title="Хватит на" end={<b>{enough(p.chips)}</b>} /><Li title="Сейчас на счёте" end={<b>{fmt(s.me.chips)}</b>} /><Li title="Станет" end={<b>{fmt(s.me.chips + p.chips)}</b>} /><Li title="Цена" end={<b>{fmt(p.rub)} ₽</b>} /></div>
    <small class="mut note">Фишки нужны только для игры. Обменять их на деньги нельзя.</small></Sheet>;
}

// ---------- Кошелёк: открывается с баланса в любом разделе ----------
const when = (t) => { const d = new Date(t), n = Date.now(), h = d.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }); return d.toDateString() === new Date(n).toDateString() ? h : d.toDateString() === new Date(n - 864e5).toDateString() ? `Вчера, ${h}` : d.toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
function Wallet() {
  const s = useS(), me = s.me, log = useData('wallet', 'wallet', {}, me.chips);
  const Q = me.quests.filter((q) => q.n >= q.need && !q.got), A = me.ach.filter((a) => a.n >= a.need && !a.got);
  const take = (n, f) => <button type="button" class="btn pri sm" onClick={f}>+{fmt(n)}</button>;
  return <Sheet title="Мои фишки">
    <div class="center purse"><Img n="chip-4" /><strong><Count v={me.chips} /></strong>{me.onTable > 0 && <small class="mut">и ещё {fmt(me.onTable)} на столе</small>}</div>
    {Q.length + A.length > 0 && <section class="grp"><h2>Можно забрать</h2><div class="list">{A.map((a) => <Li key={a.id} pic={<Medal id={a.id} s={36} />} title={a.name} sub={a.text} end={take(a.prize, () => run('achieve', { id: a.id }, won))} />)}{Q.map((q) => <Li key={q.id} art={QI[q.id] || 'star'} title={q.text} sub="Задание дня" end={take(q.prize, () => run('quest', { id: q.id }, won))} />)}</div></section>}
    <section class="grp free"><h2>Бонус каждый день</h2><Week /><div class="list"><Refill /></div></section>
    <section class="grp"><h2>Наборы фишек</h2><Packs /></section>
    {log?.length > 0 && <section class="grp"><h2>Последние движения</h2><div class="list">{log.map((x) => <Li key={x.ts + x.title} title={x.title} sub={[x.hands ? `${x.hands} ${plural(x.hands, 'раздача', 'раздачи', 'раздач')}` : x.note, when(x.ts)].filter(Boolean).join(', ')} end={<Num v={x.delta} sign class={x.delta > 0 ? 'go' : ''} />} />)}</div></section>}
  </Sheet>;
}

// ---------- Турниры ----------
const Podium = ({ list }) => <ol class="podium" aria-label="Призы">{[1, 0, 2].filter((i) => list[i]).map((i) => <li key={i} data-p={i + 1}><Img n={`cup-${i + 1}`} /><span><b>{fmt(list[i])}</b><small>{i + 1} место</small></span></li>)}</ol>;
const Faces = ({ c, n = 5, s = 32 }) => (c.who?.length > 0 ? <span class="faces" aria-label={c.who.map((p) => p.name).join(', ')}>{c.who.slice(0, n).map((p) => <Ava key={p.id} ava={p.ava} s={s} />)}{c.people > n && <i>+{c.people - n}</i>}</span> : null);
const every = (sec) => { const m = sec / 60; return `${String(m).replace('.', ',')} ${Number.isInteger(m) ? plural(m, 'минуту', 'минуты', 'минут') : 'минуты'}`; };
// Всё о турнире до записи: сколько фишек на руках, как растут ставки и кто что получит
function TourInfo({ id }) {
  const s = useS(), T = s.tours, c = [T.free, ...T.quick, ...T.own].find((x) => x?.id === id), gone = !c; useEffect(() => { if (gone) close(); }, [gone]); if (!c) return null;
  const last = Math.min(LEVELS.length, Math.ceil((c.mins * 60) / c.level)), n = c.bots ? c.size : Math.max(2, c.count), cta = c.in ? <button type="button" class="btn big" onClick={() => run('tourLeave')}>Отменить запись</button> : <button type="button" class="btn pri big" disabled={!!s.me.tour || s.me.chips < c.buy} onClick={() => run('tourJoin', { id })}>{s.me.tour ? 'Вы уже записаны в другой' : s.me.chips < c.buy ? 'Не хватает фишек' : c.buy ? `Участвовать за ${fmt(c.buy)}` : 'Участвовать бесплатно'}</button>;
  return <Sheet title={c.name} cta={cta}><div class="tinf">
    {c.fund > 0 && <div class="center tfund"><small class="mut">Призовой фонд</small><strong>{fmt(c.fund)}</strong></div>}
    {c.fund > 0 && <ol class="tpz">{c.prizes.map((p, i) => <li key={i}><Img n={`cup-${i + 1}`} /><b>{fmt(p)}</b><small>{i + 1} место</small></li>)}</ol>}
    <dl class="tfact">{[['Режим', nick(c.modeName)], ['Игроков', c.bots ? c.size : `${c.count} из ${c.size}`], ['Стек на старте', fmt(c.stack)], ['На ход', `${c.turn} секунд`], ['Скорость', tourName(c.speed)], ['Длится', `около ${c.mins} мин`]].map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
    <section class="grp"><h2>Как растут ставки</h2><p class="mut">Каждые {every(c.level)}. {n > 1 && 'Кто остался без фишек, выбывает'}</p><ol class="ladder">{LEVELS.slice(0, last).map(([a, b], i) => <li key={i} style={{ '--h': (i + 1) / last }}><i /><b>{short(a)}</b><small>{short(b)}</small></li>)}</ol></section></div></Sheet>;
}
export function Tours() {
  const s = useS(), T = s.tours, my = s.me.tour, f = T.free, info = (c) => open('tourInfo', { id: c.id });
  const act = (c, k = 'sm') => (c.in ? <button type="button" class={`btn ${k}`} onClick={() => run('tourLeave')}>Отменить</button> : <button type="button" class={`btn soft ${k}`} disabled={!!my || s.me.chips < c.buy} onClick={() => run('tourJoin', { id: c.id })}>{c.buy ? `За ${fmt(c.buy)}` : 'Записаться'}</button>);
  return <div class="page tours">
    <section class="hero" data-m={f.mode || 'silly'}>
      <header><small>Бесплатный турнир, {f.modeName}</small><h2>{fmt(f.fund)} фишек</h2></header><button type="button" class="tmore" onClick={() => info(f)}>{f.size} игроков, около {f.mins} мин<ChevronRight size={16} /></button>
      <Podium list={f.prizes} />
      <div class="join"><Faces c={f} /><small>{f.people ? `Записались ${f.people} из ${f.size}` : `Пока никого, мест ${f.size}`}{f.bots && <><br />Свободные места займут боты</>}</small></div>
      <div class="when"><span class="count"><small>Старт через</small><Left c={f} /></span>{act(f, 'big')}</div>
    </section>
    <section class="grp"><header class="hd"><h2>Быстрые</h2><small>6 игроков, старт сразу</small></header><div class="fast">{T.quick.map((c, i) => <div key={c.id} data-on={c.in || undefined}><button type="button" class="fin" aria-label={`Подробнее: ${c.name}`} onClick={() => info(c)}><Img n={['chip-1', 'chip-2', 'chip-3'][i] || 'chip-3'} />
      <dl>{c.prizes.slice(0, 2).map((p, k) => <div key={k}><dt>{k + 1} место</dt><dd>{fmt(p)}</dd></div>)}</dl><small>{c.mins} мин</small></button>
      <p>{c.in ? <span class="go">{c.startIn ? <>Старт <Left c={c} /></> : 'Ждём начала'}</span> : c.people ? <Faces c={c} n={3} s={22} /> : null}</p>{act(c)}</div>)}</div></section>
    <section class="mytour"><Img n="tickets" /><div><h2>{LOCAL ? 'Свой турнир' : 'Турнир с друзьями'}</h2><small>{LOCAL ? 'Режим, стек, скорость и призы выбираете вы' : 'Создайте свой и отправьте друзьям код'}</small></div><div class="pair">{!my && <button type="button" class="btn pri" onClick={() => open('tourCreate')}>Создать</button>}{!LOCAL && <button type="button" class="btn" onClick={() => open('join')}><Hash size={20} />Ввести код</button>}</div>
      {T.own.length > 0 && <div class="list">{T.own.map((c) => <div class="own1" key={c.id}><div class="li"><button type="button" class="lt" onClick={() => info(c)}><b>{c.name}</b><small>{nick(c.modeName)}, {c.count} из {c.size}, {c.mins} мин</small></button><Faces c={c} n={3} s={28} />{act(c)}</div>{c.in && <div class="pair">{!LOCAL && <><button type="button" class="btn" onClick={() => copy(c.code)} aria-label={`Скопировать код ${c.code}`}><Copy size={18} />{c.code}</button><button type="button" class="btn" onClick={() => open('invite')}>Позвать</button></>}{c.host && <button type="button" class="btn pri" onClick={() => run('tourStart')}>Начать</button>}</div>}</div>)}</div>}</section>
  </div>;
}
function TourEnd({ e }) {
  if (e.duel) return <DuelEnd e={e} />;
  const s = useS(), done = () => set({ tourEnd: null }), cup = e.prize > 0 && e.place <= 3;
  useEffect(() => { if (e.prize) party(); }, []);
  return <Sheet title={e.name} onClose={done}><div class="center place">{cup ? <Img n={`cup-${e.place}`} class="trophy" /> : <Fan id="duel" />}<strong>{e.place} место</strong><small class="mut">из {e.total}</small>{e.prize ? <span class="won">+{fmt(e.prize)}</span> : <small>В этот раз без приза</small>}</div><div class="pair"><button type="button" class="btn" onClick={done}>Закрыть</button>{e.again > 0 && s.me.chips >= e.again && <button type="button" class="btn pri" onClick={() => run('tourQuick', { buy: e.again }, () => { done(); set({ tab: 'tours' }); })}>Ещё раз</button>}</div></Sheet>;
}

// ---------- Друзья ----------
export function Friends() {
  const s = useS(), F = s.friends, [scope, setScope] = useState('friends'), top = useData('top:' + scope, 'top', { scope }, F.list.length)?.list;
  const none = !F.list.length && !F.incoming.length && !F.outgoing.length;
  return <div class="page friends"><div class="cols"><div>
    {F.incoming.length > 0 && <section class="grp"><h2>Хотят дружить</h2><div class="list">{F.incoming.map((f) => <div class="li fr" key={f.id}><Ava {...f} s={48} /><span class="lt"><b>{f.name}</b></span><button type="button" class="btn sm" onClick={() => run('delFriend', { id: f.id })}>Нет</button><button type="button" class="btn pri sm" onClick={() => run('addFriend', { id: f.id })}>Принять</button></div>)}</div></section>}
    {(F.list.length > 0 || F.outgoing.length > 0) && <div class="list">{F.list.map((f) => <div class="li fr" key={f.id}><button type="button" class="fmain" onClick={() => open('player', { id: f.id, f })}><Ava {...f} s={48} on={f.online} /><span class="lt"><b>{f.name}{f.plus && <Plus2 />}</b><small class={f.online ? 'go' : ''}>{f.where}</small></span></button>{f.canJoin && !s.table ? <button type="button" class="btn soft sm" onClick={() => run('joinFriend', { id: f.id })}>Подсесть</button> : <button type="button" class="ico" aria-label={`Написать: ${f.name}`} onClick={() => openDm(f)}><Chat size={24} />{f.unread > 0 && <i class="badge">{f.unread}</i>}</button>}<button type="button" class="ico" aria-label={`Передать фишки: ${f.name}`} onClick={() => openDm(f, true)}><Gift size={24} /></button></div>)}
      {F.outgoing.map((f) => <div class="li fr wait" key={f.id}><Ava {...f} s={48} /><span class="lt"><b>{f.name}</b><small>Ещё не ответил</small></span><button type="button" class="ico" aria-label={`Отозвать заявку: ${f.name}`} onClick={() => run('delFriend', { id: f.id })}><X size={22} /></button></div>)}</div>}
    {none && <div class="none"><span class="trio"><Ava ava={(s.me.own + 4) % AVAS} s={56} /><Ava ava={s.me.ava} s={76} /><Ava ava={(s.me.own + 7) % AVAS} s={56} /></span><b>Играйте со своими</b><small>Добавьте друга по имени и зовите за свой стол</small><button type="button" class="btn pri" onClick={() => open('add')}><UserPlus size={22} />Добавить друга</button></div>}
  </div><section class="grp top"><header><button type="button" class="hd" onClick={() => open('rating', { scope })}><h2>Рейтинг</h2><ChevronRight size={18} /></button><div class="duo" role="radiogroup" aria-label="Рейтинг">{[['friends', 'Друзья'], ['all', 'Все']].map(([k, t]) => <button type="button" role="radio" key={k} aria-checked={scope === k} onClick={() => setScope(k)}>{t}</button>)}</div></header>
    <div class="list">{(top || []).slice(0, 10).map((p, i) => <button type="button" key={p.key} class={`li ${p.me ? 'me' : ''}`} onClick={() => who(p)}><span class="pos">{i + 1}</span><Face1 p={p} s={40} /><span class="lt"><b>{p.name}</b></span><Num v={p.n} sign class="end" /></button>)}</div>
    {top && !top.length && <p class="mut">На этой неделе ещё никто не играл</p>}
  </section></div></div>;
}
function AddFriend() {
  const s = useS(), [name, setName] = useState('');
  const add = (e) => { e.preventDefault(); if (name.trim()) run('addFriend', { name }, (r) => { toast(`Заявка отправлена: ${r.name}`, 'good'); close(); }); };
  return <Sheet title="Добавить друга" cta={<button type="submit" form="addf" class="btn pri big" disabled={!name.trim()}>Отправить заявку</button>}><form id="addf" onSubmit={add}><label class="inp"><input aria-label="Имя игрока" placeholder="Имя друга в игре" maxLength={14} autocomplete="off" value={name} onInput={(e) => setName(e.target.value)} /></label></form>
    <div class="list"><Li title="Ваше имя" sub="Его можно отправить другу" end={<button type="button" class="btn soft sm" onClick={() => copy(s.me.name, 'Имя')}><Copy size={18} />{s.me.name}</button>} /></div></Sheet>;
}
export const openDm = (f, gift) => { set({ dm: { id: f.id, name: f.name, ava: f.ava, on: f.online, gift, list: [] }, sheet: { k: 'dm' } }); call('dms', { id: f.id }, true).then((list) => S.dm?.id === f.id && set({ dm: { ...S.dm, list, got: true } }), () => {}); };
function Dm() {
  const s = useS(), d = s.dm, [text, setText] = useState(''), [gift, setGift] = useState(!!d?.gift), [sum, setSum] = useState(() => Math.max(100, Math.min(1000, s.me.chips, s.me.giftLeft)));
  if (!d) return null;
  const send = (e) => { e.preventDefault(); if (text.trim()) run('dm', { id: d.id, text }, () => setText('')); };
  const max = Math.min(s.me.chips, s.me.giftLeft), can = s.table?.code || s.me.tour?.code, low = 100, step = max < 5000 ? 100 : max < 50000 ? 500 : 1000, no = max < low, put = (n) => setSum(Math.max(low, Math.min(max, n)));
  const foot = gift ? <div class="giftbox"><label class="gsum"><input inputMode="numeric" pattern="[0-9]*" aria-label="Сколько передать" value={sum ? fmt(sum) : ''} disabled={no} style={{ width: `${Math.max(2, fmt(sum || 0).length) + 0.5}ch` }} onFocus={(e) => e.target.select()} onInput={(e) => { const n = Math.min(max, +e.target.value.replace(/\D/g, '').slice(0, 9)); setSum(n); e.target.value = n ? fmt(n) : ''; }} onBlur={() => put(sum)} /></label>
    <Slide label="Сколько передать" text={fmt(sum)} disabled={no} pos={no ? 0 : (Math.max(low, sum) - low) / (max - low || 1)} onPos={(f) => put(f > 0.99 ? max : f < 0.01 ? low : Math.round((low + f * (max - low)) / step) * step)} onStep={(d) => put(sum + d * step)} /><div class="ends"><span>{no ? 'Сегодня больше нельзя' : fmt(low)}</span><span>{fmt(max)}</span></div>
    <div class="pair"><button type="button" class="btn" onClick={() => setGift(false)}>Назад</button><button type="button" class="btn pri" disabled={no || sum < low} onClick={() => run('gift', { id: d.id, amount: sum }, () => { setGift(false); party(); })}>Передать</button></div></div>
    : <form class="compose" onSubmit={send}><button type="button" class="ico" aria-label="Передать фишки" onClick={() => setGift(true)}><Gift size={24} /></button>{can && <button type="button" class="ico" aria-label="Позвать к себе" onClick={() => run('invite', { id: d.id })}><UserPlus size={24} /></button>}<input aria-label="Сообщение" placeholder="Сообщение" maxLength={300} value={text} onInput={(e) => setText(e.target.value)} /><button class="ic pri" type="submit" aria-label="Отправить" disabled={!text.trim()}><ArrowUp size={20} /></button></form>;
  return <Sheet title={d.name} tall cta={foot} left={<button type="button" class="avbtn" aria-label="Профиль" onClick={() => open('player', { id: d.id, f: d })}><Ava ava={d.ava} s={36} on={d.on} /></button>}>
    <div class="msgs dm">{d.list.length ? d.list.slice().reverse().map((m) => <p key={m.id} class={`${m.a === s.me.id ? 'my' : ''} ${m.chips ? 'gift' : ''}`}>{m.chips ? <><small>{m.a === s.me.id ? 'Вы передали' : 'Вам передали'}</small><Num v={m.chips} /></> : m.text}{m.code && m.a !== s.me.id && <button type="button" class="btn sm" onClick={() => run('join', { code: m.code }, () => close())}>Войти · {m.code}</button>}</p>) : d.got && <div class="none"><Ava ava={d.ava} s={72} /><small>Напишите первым</small></div>}</div>
  </Sheet>;
}

// Показ сброса: та же анимация, что за столом. В витрине это застывший кадр, в окне товара она идёт по кругу
const FREEZE = { classic: 0.2, fan: 0.5, whirl: 0.42, plane: 0.44, magic: 0.62, shards: 0.42, fire: 0.5, hole: 0.36, glitch: 0.5, midas: 0.27 };
export function TossDemo({ id, live }) {
  const el = useRef(), w = live ? 74 : 36, h = Math.round(w * 1.4), W = live ? 300 : 92, H = live ? 250 : 92;
  useEffect(() => {
    let off = false, all = [], t; const box = el.current, layer = box.lastChild, cards = [...box.querySelectorAll('.flip')];
    const at = (k) => (live ? [W / 2 + (k ? 1 : -1) * (w / 2 + 4), H - h / 2 - 14] : [W / 2 + (k ? 1 : -1) * (w / 2 + 2), H - h / 2 - 5]), to = live ? [W / 2, id === 'plane' ? 104 : 40] : [W / 2, 22];
    const end = () => Math.max(...all.map((x) => x.effect.getComputedTiming().endTime));
    const go = (stop) => {
      layer.replaceChildren(); all = cards.flatMap((f, k) => foldFx(layer, f, { p: at(k), to, k, style: id, w, h, W, end: 0.6, stay: stop, open: true })); cards.forEach((c) => { c.style.visibility = 'hidden'; });
      if (stop) { const t0 = end() * FREEZE[id]; all.forEach((a) => { a.pause(); a.currentTime = t0; }); }
    };
    const whole = () => { layer.replaceChildren(); cards.forEach((c, k) => { c.style.visibility = ''; c.animate([{ transform: 'translateY(16px)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 320, delay: k * 70, easing: 'cubic-bezier(.2,.75,.25,1)', fill: 'backwards' }); }); };
    // Целые карты, бросок, пауза и заново: по кругу видно, что именно покупаешь
    const loop = () => { if (off) return; if (document.hidden) { t = setTimeout(loop, 600); return; } go(); t = setTimeout(() => { whole(); t = setTimeout(loop, live ? 1000 : 1500); }, end() + 180); };
    if (still.matches) { go(true); return () => { off = true; }; }
    if (live) { t = setTimeout(loop, 450); return () => { off = true; clearTimeout(t); }; }
    // В списке крутятся только видимые плитки и со сдвигом, чтобы не стартовать разом
    const io = new IntersectionObserver(([e]) => { clearTimeout(t); if (e.isIntersecting) t = setTimeout(loop, 250 + Object.keys(FREEZE).indexOf(id) * 230); else whole(); }, { threshold: 0.6 });
    io.observe(box); return () => { off = true; io.disconnect(); clearTimeout(t); };
  }, [id, live]);
  return <span class={`tossd ${live ? 'live' : ''}`} ref={el} style={{ '--w': `${w}px`, width: `${W}px`, height: `${H}px` }} aria-hidden="true"><span class="two-c">{[48, 45].map((c) => <span class="flip up" key={c}><span class="in"><span class="bk"><Card c={-1} back={S.me.back} /></span><span class="fc"><Card c={c} /></span></span></span>)}</span><span class="fxl" /></span>;
}

// ---------- Кабинет ----------
export const SUBS = { stats: 'Статистика', ach: 'Награды', hist: 'История', set: 'Настройки' };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export const SubPage = ({ id }) => { const P = { stats: Stats, ach: Achs, hist: Hist, set: Settings }[id]; return <div class="page subp"><P /></div>; };
// Карточка игрока: цельная, в цвете темы, которую он выбрал. С Plus она из чёрного атласа. Друзья видят её такой же
const Pcd = ({ p, on, onName, onRank, children }) => { const T = onName ? 'button' : 'div', B = onRank ? 'button' : 'div'; return <div class="pcd" data-room={p.deco ? 'gold' : p.room || 'classic'}>
  <T class="pcd-top" {...(onName ? { type: 'button', onClick: onName, 'aria-label': 'Изменить имя и аватар' } : {})}><Hero ava={p.ava} on={on} /><span class="pcd-n"><b>{p.name}</b>{p.plus && <Plus2 />}</span>{onName && <Pencil size={20} class="pen" />}</T>
  <B class="rk" {...(onRank ? { type: 'button', onClick: onRank, 'aria-label': 'Все ранги' } : {})}>{p.level ? <Rk level={p.level} s={48} /> : null}<span class="rkb"><b>{p.rank}</b>{children}</span></B></div>; };
const Me = () => { const me = useS().me, plus = me.plus > 0; return <Pcd p={{ ...me, plus, room: roomOf(me), deco: plus && me.prefs.deco !== false }} onName={() => open('name')} onRank={() => open('ranks')}><Bar v={me.xp} n={me.xpNeed} /><small>До ранга «{me.rankNext}» {fmt(me.xpNeed - me.xp)} опыта</small></Pcd>; };
function Ranks() {
  const s = useS(), me = s.me, L = s.info.ranks, at = L.findLastIndex((r) => r.level <= me.level);
  return <Sheet title="Ранги"><ol class="ranks">{L.map((r, i) => <li key={r.level} class={i === at ? 'cur' : i < at ? 'was' : ''}><Rk i={i} s={50} /><span><b>{r.name}</b>{i === at && <small>Вы здесь</small>}</span><em>{i > at ? `${fmt(r.xp)} опыта` : i < at ? <Check size={20} /> : ''}</em></li>)}</ol><small class="mut note">Опыт идёт за каждую раздачу и победу{me.plus ? ', с Plus вдвое' : ''}.</small></Sheet>;
}
const Hd = ({ t, k, e }) => <button type="button" class="hd" onClick={() => set({ sub: k })}><h2>{t}</h2><small>{e || 'Все'}</small><ChevronRight size={18} /></button>;
// Пока нечего считать, показываем ближайшие цели и сколько до них осталось
const NEAR = ['first', 'h100', 'twin', 'bluff25', 'full', 'gift', 'rules', 'quads', 'h1000', 'rich', 'twin5', 'sf'];
const near = (me) => me.ach.filter((a) => !a.got).sort((a, b) => (b.id === 'first') - (a.id === 'first') || b.n / b.need - a.n / a.need || NEAR.indexOf(a.id) - NEAR.indexOf(b.id));
const Goals = () => { const me = useS().me; return <section class="grp"><h2>Ближайшие цели</h2><div class="list">{near(me).slice(0, 3).map((a) => { const ok = a.n >= a.need; return <button type="button" class="li goal" key={a.id} onClick={() => open('ach', { id: a.id })}><Medal id={a.id} s={48} /><span class="lt"><b>{a.text}</b>{ok ? <small class="go">Можно забрать</small> : <span class="prog"><Bar v={a.n} n={a.need} /><small>{fmt(a.n)} из {fmt(a.need)}</small></span>}</span><Sum v={a.prize} sign /></button>; })}</div><button type="button" class="btn pri" onClick={() => set({ tab: 'play', sub: null })}>Играть</button></section>; };
const Shelf = ({ n = 4 }) => { const me = useS().me, got = me.ach.filter((a) => a.got), l = [...me.ach.filter((a) => a.n >= a.need && !a.got), ...got.slice().reverse(), ...near(me).filter((a) => a.n < a.need)].slice(0, n); return <section class="grp"><Hd t="Награды" k="ach" e={`${got.length} из ${me.ach.length}`} /><div class="shelf">{l.map((a) => { const ok = a.n >= a.need; return <button type="button" key={a.id} class={a.got ? 'got' : ok ? 'ok' : 'no'} onClick={() => open('ach', { id: a.id })}><Medal id={a.id} s={60} /><b>{a.name}</b>{ok && !a.got && <small class="go">Забрать</small>}</button>; })}</div></section>; };
const Recent = () => { const h = useData('history', 'history', {}, useS().me.chips); return h?.length ? <section class="grp"><Hd t="Последние игры" k="hist" /><div class="list hist">{h.slice(0, 4).map((x) => <HRow key={x.ts} x={x} />)}</div></section> : null; };
const Tl = ({ id, n, v, t }) => <W id={id}><Art n={n} s={28} /><b>{v}</b><small>{t}</small></W>;
const Digits = () => { const st = useS().me.stats;
  return <section class="grp"><Hd t="Статистика" k="stats" e="Подробнее" /><div class="bento"><Form /><WinW st={st} /><PotW v={st.bigpot} t="Лучший банк" /><RunW st={st} /><Best st={st} /></div></section>; };
export function Cabinet() {
  const s = useS(), me = s.me, desk = s.layout === 'desk', sub = s.sub, n = me.ach.filter((a) => a.n >= a.need && !a.got).length;
  const main = <>{me.stats.wins ? <Digits /> : <Goals />}<Shelf n={desk ? 6 : 4} /><Recent /></>;
  if (desk) return <div class="page cabdesk"><div class="cabroot"><Me /><nav class="list" aria-label="Кабинет">{[['stats', 'chart_multiple', SUBS.stats], ['ach', 'trophy', SUBS.ach], ['hist', 'history', SUBS.hist], ['set', 'settings', SUBS.set]].map(([k, a, t]) => <Li key={k} art={a} class={sub === k ? 'cur' : ''} title={t} end={k === 'ach' && n > 0 ? <i class="badge">{n}</i> : undefined} onClick={() => set({ sub: sub === k ? null : k })} />)}</nav><PlusCard /></div>
    <section class="cabsub" key={sub}>{sub ? <><button type="button" class="ttl" onClick={() => set({ sub: null })}><ChevronLeft size={24} /><h2>{SUBS[sub]}</h2></button><SubPage id={sub} /></> : <div class="stack-v">{main}</div>}</section></div>;
  return <div class="page cab"><Me /><div class="cabroot">{main}<PlusCard /></div></div>;
}
const spent = (n) => (n < 60 ? `${n || 0} с` : n < 3600 ? `${Math.floor(n / 60)} мин` : `${(n / 3600).toFixed(n < 36000 ? 1 : 0).replace('.', ',')} ч`);
const Split = ({ st }) => { const lost = Math.max(0, st.shows - st.showWins), rows = [['w', 'Выиграли на вскрытии', st.showWins], ['b', 'Забрали без вскрытия', st.bluff], ['l', 'Проиграли на вскрытии', lost], ['f', 'Сбросили карты', Math.max(0, st.hands - st.bluff - st.showWins - lost)]];
  return <><b>{fmt(st.hands)} {plural(st.hands, 'раздача', 'раздачи', 'раздач')}</b><span class="stackb" aria-hidden="true">{rows.map(([k, , n]) => n > 0 && <i key={k} class={k} style={{ flexGrow: n }} />)}</span><ul>{rows.map(([k, t, n]) => <li key={k}><i class={k} />{t}<b>{pct(n, st.hands)}%</b></li>)}</ul></>; };
// Подробности по нажатию на виджет
const Last = ({ list, t }) => list.length > 0 && <section class="grp"><h2>{t}</h2><div class="list hist">{list.map((x) => <HRow key={x.ts} x={x} />)}</div></section>;
const TITLE = { win: 'Победы', form: 'Последние игры', pot: 'Банки', run: 'Серия побед', best: 'Лучшая комбинация', sec: 'Время в игре', tours: 'Турниры' };
function Stat({ id }) {
  const me = useS().me, st = me.stats, h = useData('history', 'history', {}, me.chips) || [], per = st.hands ? Math.round(st.sec / st.hands) : 0;
  const go = (t, f) => <button type="button" class="btn big" onClick={() => { close(); set(f); }}>{t}</button>, all = go('Вся история', { tab: 'me', sub: 'hist' });
  const Big = ({ v, t, n }) => <div class="big1">{n && <Img n={n} />}<strong>{v}</strong><small>{t}</small></div>;
  if (id === 'win') return <Sheet title={TITLE.win}><div class="big1"><Ten st={st} /><strong>{pct(st.wins, st.hands)}%</strong><small>{fmt(st.wins)} {plural(st.wins, 'победа', 'победы', 'побед')} из {fmt(st.hands)}</small></div><div class="tl split"><Split st={st} /></div><small class="mut note">За столом на шестерых в среднем выигрывают каждую шестую раздачу, это 17%.</small></Sheet>;
  if (id === 'form') return <Sheet title={TITLE.form} cta={all}><Form plain /><Last t="Подробно" list={h.slice(0, 6)} /></Sheet>;
  if (id === 'pot') return <Sheet title={TITLE.pot}><Big n="chip-5" v={fmt(st.bigpot)} t="самый большой банк, который вы забрали" /><div class="list"><Li title="Средний банк" end={<b>{fmt(st.avgPot)}</b>} /><Li title="Забрали без вскрытия" end={<b>{fmt(st.bluff)}</b>} /></div><Last t="Крупные выигрыши" list={h.filter((x) => x.delta > 0).sort((a, b) => b.delta - a.delta).slice(0, 4)} /></Sheet>;
  if (id === 'run') { const g = h.filter((x) => x.delta && x.cards.length).slice(0, 14); return <Sheet title={TITLE.run} cta={all}><Big v={st.runMax || 0} t={plural(st.runMax || 0, 'победа подряд, ваш рекорд', 'победы подряд, ваш рекорд', 'побед подряд, ваш рекорд')} /><Spades st={st} max={10} />{g.length > 0 && <section class="grp"><h2>Последние раздачи</h2><div class="streak">{g.map((x) => <i key={x.ts} class={x.delta > 0 ? 'w' : ''} title={x.title}>{x.delta > 0 ? <Check size={16} /> : <X size={14} />}</i>)}</div></section>}</Sheet>; }
  if (id === 'best') { const n = COMBOS.findIndex(([t]) => st.best.name.toLowerCase().startsWith(t.toLowerCase().slice(0, 6))); return <Sheet title={TITLE.best}><div class="big1"><span class="hand5">{st.best.cards.map((c) => <Card key={c} c={c} />)}</span><b>{st.best.name}</b>{n > 0 && <small>Сильнее {plural(n, 'только', 'только', 'ещё')} {n} {plural(n, 'комбинация', 'комбинации', 'комбинаций')}</small>}</div><Combos list={COMBOS} cur={n} /></Sheet>; }
  if (id === 'tours') return <Sheet title={TITLE.tours} cta={go('К турнирам', { tab: 'tours', sub: null })}><Big n="cup-1" v={fmt(st.tourWins)} t={`${plural(st.tourWins, 'победа', 'победы', 'побед')} из ${fmt(st.tours)} ${plural(st.tours, 'турнира', 'турниров', 'турниров')}`} /><Last t="Последние" list={h.filter((x) => !x.cards.length).slice(0, 5)} /></Sheet>;
  return <Sheet title={TITLE.sec}><Big v={spent(st.sec)} t="за столом" /><div class="list"><Li title="Раздач сыграно" end={<b>{fmt(st.hands)}</b>} />{per > 0 && <Li title="В среднем на раздачу" end={<b>{spent(per)}</b>} />}</div></Sheet>;
}
function Stats() {
  const st = useS().me.stats;
  if (!st.hands) return <div class="none"><Fan id="classic" /><b>Здесь появится ваша игра</b><small>Победы, банки и лучшая комбинация</small><button type="button" class="btn pri" onClick={() => set({ tab: 'play', sub: null })}>Играть</button></div>;
  return <div class="stack-v stats bento">
    <W id="form" class="total"><small>Итог за всё время</small><strong class={st.net < 0 ? 'neg' : ''}>{st.net > 0 && '+'}<Count v={st.net} /></strong></W>
    <Form />
    <WinW st={st} /><PotW v={st.bigpot} t="Лучший банк" /><RunW st={st} />
    <Best st={st} />
    <W id="win" class="split"><Split st={st} /></W>
    <Tl id="pot" n="savings" v={fmt(st.avgPot)} t="средний банк" /><Tl id="sec" n="history" v={spent(st.sec)} t="в игре" /><Tl id="tours" n="trophy" v={`${fmt(st.tourWins)} из ${fmt(st.tours)}`} t="турниров выиграно" /><Tl id="rules" n="puzzle_piece" v={`${st.rules} из ${S.info.rules.length}`} t="правил покорено" />
  </div>;
}
const Achs = () => { const me = useS().me; return <div class="badges">{me.ach.map((a) => { const ok = a.n >= a.need; return <button type="button" key={a.id} class={a.got ? 'got' : ok ? 'ok' : 'no'} onClick={() => open('ach', { id: a.id })}><Medal id={a.id} /><b>{a.name}</b>{a.got ? <small>Получено</small> : ok ? <small class="go">Забрать</small> : <Bar v={a.n} n={a.need} />}</button>; })}</div>; };
function AchCard({ id }) {
  const s = useS(), a = s.me.ach.find((x) => x.id === id), ok = a.n >= a.need;
  return <Sheet title={a.name} cta={a.got ? null : <button type="button" class="btn pri big" disabled={!ok} onClick={() => run('achieve', { id }, (r) => { won(r); close(); })}>{ok ? 'Забрать' : 'Приз'} {fmt(a.prize)}</button>}><div class="center achc"><Medal id={id} s={120} /><p>{a.text}</p>{a.got ? <Done /> : a.need > 1 && <><Bar v={a.n} n={a.need} /><small class="mut">{fmt(a.n)} из {fmt(a.need)}</small></>}</div></Sheet>;
}
const FC = { classic: 48, line: 45, bold: 41, press: 44, pop: 46, ink: 40, pixel: 49, giant: 45, deco: 48, kin: 48, holo: 45 };
// Нажатие на товар: своё надеваем, чужое открываем на покупку
const owns = (me, id, it) => me.items.includes(id) || (!it.plus && !it.price);
const pickItem = (me, id, it) => (owns(me, id, it) || (it.plus && me.plus) ? run('buy', { id }) : it.plus ? open('plus') : open('item', { id }));
const good = (id, big) => { const [k, v] = id.split(':'); if (k === 'room') return <RoomPic k={v} big={big} />; return k === 'toss' ? <TossDemo id={v} live={big} /> : k === 'back' ? <Card c={-1} back={v} k={big ? 'xl' : 'md'} /> : big ? <span class="trio">{[48, 45, 34].map((c) => <Card key={c} c={c} face={v} k="xl" />)}</span> : <Card c={FC[v] ?? 41} face={v} k="md" />; };
function Item({ id }) { const s = useS(), it = s.info.shop[id], no = s.me.chips < it.price; return <Sheet title={it.name} cta={<button type="button" class="btn pri big" disabled={no} onClick={() => run('buy', { id }, () => { close(); party(); })}>{no ? `Нужно ${fmt(it.price)} фишек` : `Купить за ${fmt(it.price)}`}</button>}><div class={`center show ${id.startsWith('toss') ? 'wide' : ''}`}>{good(id, true)}</div></Sheet>; }
// В турнире вместо карт кубок за призовое место, без приза билет
const cupOf = (x) => { const m = x.delta > 0 && /^([1-3]) место/.exec(x.note); return m && `cup-${m[1]}`; };
const HRow = ({ x }) => <div class="li"><span class="minis">{x.cards.length ? x.cards.slice(0, 2).map((c) => <Card c={c} k="xs" />) : <Img n={cupOf(x) || 'tickets'} />}</span><span class="lt"><b>{x.title}</b><small>{x.note}</small></span><Num v={x.delta} sign class={`end ${x.delta > 0 ? 'plus' : ''}`} /></div>;
function Hist() {
  const s = useS(), h = useData('history', 'history', {}, s.me.chips);
  const dayOf = (t) => { const d = new Date(t).toDateString(), n = Date.now(); return d === new Date(n).toDateString() ? 'Сегодня' : d === new Date(n - 864e5).toDateString() ? 'Вчера' : new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
  const g = []; h?.forEach((x) => { const d = dayOf(x.ts); if (g.at(-1)?.[0] !== d) g.push([d, []]); g.at(-1)[1].push(x); });
  if (h && !h.length) return <div class="none"><Fan id="classic" /><b>Пока пусто</b><small>Сыграйте первую раздачу</small><button type="button" class="btn pri" onClick={() => set({ tab: 'play', sub: null })}>Играть</button></div>;
  return <div class="stack-v">{g.map(([d, l]) => <section class="grp" key={d}><h2>{d}</h2><div class="list hist">{l.map((x) => <HRow key={x.ts} x={x} />)}</div></section>)}</div>;
}
const Goo = ({ size = 20 }) => <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;
const Yan = ({ size = 20 }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#FC3F1D" /><path fill="#fff" d="M13.6 18.7h2.2V5.3h-3.2c-3.2 0-4.9 1.65-4.9 4.07 0 1.94.92 3.08 2.57 4.26l-2.86 5.07h2.4l3.19-5.7-1.1-.74c-1.34-.9-2-1.61-2-3.13 0-1.34.95-2.25 2.74-2.25h.96z" /></svg>;
const SVC = [['google', 'Google', Goo], ['apple', 'Apple', Apple], ['yandex', 'Яндекс', Yan]];
const Social = () => { const a = useS().info.auth, any = SVC.some(([k]) => a[k]); return <div class="social"><div>{SVC.map(([k, t, I]) => <button type="button" class="btn" disabled={!a[k]} aria-label={`Войти через ${t}`} onClick={() => away('social', { p: k })}><I size={22} />{t}</button>)}</div>{!any && <small class="mut">Вход через сервисы скоро заработает</small>}</div>; };
function Settings() {
  const s = useS(), p = s.me.prefs, up = (d) => run('prefs', d), sw = (k, icon, label, def, sub) => <Switch icon={icon} label={label} sub={sub} value={def ? p[k] !== false : !!p[k]} onChange={(v) => up({ [k]: v })} />;
  return <div class="stack-v sets">
    <section class="grp"><h2>Вид</h2><Seg label="Тема" value={p.theme || 'auto'} onChange={(v) => up({ theme: v })} options={[['light', <><Sun size={18} />Светлая</>], ['dark', <><Moon size={18} />Тёмная</>], ['auto', <><SunMoon size={18} />Авто</>]]} />
      <div class="rooms" role="radiogroup" aria-label="Цвет темы">{Object.entries(s.info.shop).filter(([id]) => id.startsWith('room:')).map(([id, it]) => <button type="button" role="radio" key={id} aria-checked={id === `room:${roomOf(s.me)}`} onClick={() => pickItem(s.me, id, it)}><RoomPic k={id.slice(5)} /><b>{it.name}</b>{owns(s.me, id, it) || (it.plus && s.me.plus) ? null : it.plus ? <Plus2 /> : <small class="sum"><Coin s={12} />{fmt(it.price)}</small>}</button>)}</div></section>
    <section class="grp"><h2>Профиль</h2><div class="list">{s.me.plus > 0 ? sw('deco', Sparkle, 'Карточка Plus', true, 'Чёрная с золотом вместо цвета темы') : <Li icon={Sparkle} title="Карточка Plus" sub="Чёрная с золотом вместо цвета темы" end={<Plus2 />} onClick={() => open('plus')} />}</div></section>
    <section class="grp"><h2>Стол</h2><TablePick value={tableOf(s.me)} onChange={(v) => up({ bg: v })} /></section>
    <section class="grp"><h2>Темп соперников</h2><Seg label="Темп соперников" value={p.pace || 'normal'} onChange={(v) => up({ pace: v })} options={[['slow', 'Спокойно'], ['normal', 'Обычно'], ['fast', 'Быстро']]} /><small class="mut note">Когда за столом вы и боты</small></section>
    <section class="grp"><h2>Карты</h2><div class="list">{sw('four', Palette, 'Четыре цвета мастей')}{sw('hint', Bulb, 'Подсказывать комбинацию', true)}{sw('peek', EyeOff, 'Прятать свои карты', false, 'Видны, пока держите палец')}</div></section>
    <section class="grp"><h2>Управление</h2><div class="list">{sw('swipe', ArrowUp, 'Сброс смахиванием вверх', true)}{sw('sure', Lock, 'Переспрашивать олл-ин', true)}{sw('lefty', Hand, 'Кнопки для левой руки')}</div></section>
    <section class="grp"><h2>Звук и отклик</h2><div class="list">{sw('sound', Sound, 'Звук', true)}{(canVibrate || apple) && sw('vibro', Vibrate, 'Вибрация', true, apple ? 'На iPhone только от нажатия кнопок' : '')}{sw('emo', Smile, 'Эмоции соперников', true)}</div></section>
    <section class="grp"><h2>Экран</h2><div class="list">{sw('wake', Sun, 'Не гасить за столом', true)}{sw('calm', Sparkle, 'Меньше движения')}</div></section>
    {!LOCAL && <section class="grp"><h2>Быстрый вход</h2><div class="list">{SVC.map(([k, t, I]) => { const on = s.me.links.includes(k), can = s.info.auth[k]; return <Li key={k} pic={<span class="tile"><I size={24} /></span>} title={t} end={on ? <Done t="Привязан" /> : can ? <button type="button" class="btn soft sm" onClick={() => away('social', { p: k })}>Привязать</button> : 'Скоро'} />; })}</div></section>}
    <section class="grp"><h2>Помощь</h2><div class="list"><Li icon={Chat} title="Поддержка" sub="Ошибка, идея или вопрос" onClick={() => open('support')} /></div></section>
    <section class="grp"><h2>Аккаунт</h2><div class="list"><Li icon={User} title="Имя и аватар" onClick={() => open('name')} />{!LOCAL && <><Li icon={Key} title="Пароль" end={s.me.hasPass ? 'Задан' : 'Не задан'} onClick={() => open('pass')} /><Li icon={Swap} title="Войти в другой" onClick={() => open('login')} /></>}<Li icon={LogOut} title="Выйти" go={false} onClick={() => open('quit')} /><Li icon={X} title="Удалить аккаунт" danger go={false} onClick={() => open('erase')} /></div><small class="mut note">{LOCAL ? 'Прогресс хранится только в этом браузере. ' : s.me.hasPass ? 'Вход с любого устройства по имени и паролю. ' : 'С паролем можно войти с другого устройства. '}Фишки игровые, на деньги не меняются.</small></section>
  </div>;
}

// ---------- Окна ----------
function Quit() {
  const done = () => { set({ sheet: null, sub: null, tab: 'play' }); sync(); };
  return <Sheet title="Выйти?" cta={<div class="stack-v"><button type="button" class="btn pri big" onClick={() => run(LOCAL ? 'signOut' : 'logout', {}, done)}>Выйти</button><button type="button" class="btn quiet" onClick={close}>Отмена</button></div>}>
    <p class="ask">{LOCAL ? 'Откроется первый экран. Прогресс останется в этом браузере: назовите себя снова и продолжайте.' : 'Войти обратно можно по имени и паролю.'}</p></Sheet>;
}
// Последний шаг удаления: кнопку держат три секунды, случайным касанием её не нажать
const HOLD = 3000;
function HoldBtn({ children, onDone }) {
  const [on, setOn] = useState(false), t = useRef(0), stop = () => { clearTimeout(t.current); setOn(false); };
  const go = () => { clearTimeout(t.current); setOn(true); t.current = setTimeout(() => { setOn(false); onDone(); }, HOLD); };
  useEffect(() => () => clearTimeout(t.current), []);
  const key = (e) => e.key === ' ' || e.key === 'Enter';
  return <button type="button" class={`btn big red holdb ${on ? 'on' : ''}`} style={{ '--hold': `${HOLD}ms` }} onPointerDown={(e) => { if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); go(); }} onPointerUp={stop} onPointerCancel={stop} onContextMenu={(e) => e.preventDefault()}
    onKeyDown={(e) => { if (key(e)) { e.preventDefault(); if (!e.repeat) go(); } }} onKeyUp={(e) => key(e) && stop()} onBlur={stop}><i /><span>{on ? 'Не отпускайте' : children}</span></button>;
}
function Erase() {
  const s = useS(), me = s.me, [step, setStep] = useState(0), [n, setN] = useState(''), same = n.trim().toLowerCase() === me.name.toLowerCase();
  const bought = me.items.filter((id) => s.info.shop[id]?.price > 0).length, got = me.ach.filter((a) => a.got).length, pals = s.friends.list.length;
  const lost = [['Фишки', fmt(me.chips + me.onTable)], ['Ранг', me.rank], got && ['Награды', got], bought && ['Покупки в магазине', bought], pals && ['Друзья и переписка', pals], me.plus > 0 && ['BLEFF Plus', `до ${till(me.plus)}`]].filter(Boolean);
  const done = () => { set({ sheet: null, sub: null, tab: 'play' }); sync(); toast('Аккаунт удалён'); };
  const stay = <button type="button" class="btn quiet" onClick={close}>Оставить аккаунт</button>;
  const W = [
    { t: 'Удалить аккаунт?', cta: <><button type="button" class="btn pri big" onClick={close}>Оставить аккаунт</button><button type="button" class="btn quiet redt" onClick={() => setStep(1)}>Продолжить удаление</button></>,
      body: <><p class="ask">Вот что пропадёт навсегда</p><dl class="lost">{lost.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></> },
    { t: 'Это точно вы?', cta: <><button type="submit" form="era" class="btn red big" disabled={!same}>Дальше</button>{stay}</>,
      body: <form id="era" class="stack-v" onSubmit={(e) => { e.preventDefault(); if (same) { document.activeElement?.blur(); setStep(2); } }}><p class="ask">Введите своё имя в игре: <b>{me.name}</b></p><label class="inp"><input aria-label="Имя в игре" placeholder="Имя в игре" autocomplete="off" autocapitalize="off" spellcheck={false} value={n} onInput={(e) => setN(e.target.value)} /></label></form> },
    { t: 'Последний шаг', cta: <><HoldBtn onDone={() => run('delAccount', { name: n }, done)}>Удерживайте 3 секунды</HoldBtn>{stay}</>,
      body: <p class="ask">Аккаунт <b>{me.name}</b> удалится сразу. Вернуть его не сможем даже мы.</p> },
  ][step];
  return <Sheet title={W.t} left={step > 0 && <button type="button" class="ic" aria-label="Назад" onClick={() => setStep(step - 1)}><ChevronLeft size={20} /></button>} cta={<div class="stack-v" key={step}>{W.cta}</div>}>
    <div class="era" key={step}><span class="dots3" role="img" aria-label={`Шаг ${step + 1} из 3`}>{[0, 1, 2].map((i) => <i key={i} class={i <= step ? 'on' : ''} />)}</span>{W.body}</div></Sheet>;
}
// Снимок с телефона весит мегабайты: уменьшаем до читаемого размера ещё до отправки, заодно пропадают координаты съёмки
const SHOTS = 3, shrink = (img, side, q) => { const k = Math.min(1, side / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(img.naturalWidth * k)); c.height = Math.max(1, Math.round(img.naturalHeight * k)); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', q); };
async function photo(file) {
  const url = URL.createObjectURL(file), img = new Image(); img.src = url;
  try { await img.decode(); let data; for (const [side, q] of [[1800, 0.84], [1600, 0.76], [1280, 0.7], [1000, 0.6]]) { data = shrink(img, side, q); if (data.length < 580000) break; } const bin = atob(data.split(',')[1]); return { data, mini: shrink(img, 220, 0.72), file: new File([Uint8Array.from(bin, (c) => c.charCodeAt(0))], 'bleff.jpg', { type: 'image/jpeg' }) }; } finally { URL.revokeObjectURL(url); }
}
const KINDS = [['bug', 'Ошибка'], ['idea', 'Идея'], ['ask', 'Вопрос']];
function Support() {
  const s = useS(), [kind, setKind] = useState('bug'), [text, setText] = useState(''), [list, setList] = useState([]), [pics, setPics] = useState([]), [busy, setBusy] = useState(false), pick = useRef();
  useEffect(() => { call('tickets').then((r) => setList(r.list), () => {}); }, []);
  const add = async (files) => {
    const l = [...files].filter((f) => /^image\//.test(f.type) || /\.hei[cf]$/i.test(f.name)); if (!l.length) return; if (l.length > SHOTS - pics.length) toast(`Не больше ${SHOTS} фото`); setBusy(true);
    for (const f of l.slice(0, SHOTS - pics.length)) try { const p = await photo(f); setPics((x) => [...x, p].slice(0, SHOTS)); } catch { toast('Это фото не открылось'); } setBusy(false);
  };
  const send = async (e) => {
    e.preventDefault(); if (busy) return; const body = text.trim(), name = KINDS.find((k) => k[0] === kind)[1];
    // В пробной версии сервера нет: письмо отправляет сам игрок через меню телефона
    if (LOCAL) { const msg = `BLEFF · ${name}\nОт: ${s.me.name}\n\n${body}`; const files = pics.map((p) => p.file), withPics = files.length > 0 && navigator.canShare?.({ files }); if (navigator.share && (withPics || !files.length)) navigator.share(withPics ? { text: msg, files } : { text: msg }).catch(() => {}); else navigator.clipboard?.writeText(msg).then(() => toast(files.length ? 'Текст скопирован, фото приложите сами' : 'Текст скопирован', 'good'), () => {}); }
    setBusy(true);
    try { const ids = []; for (const p of pics) ids.push((await call('ticketPhoto', { mini: p.mini, data: LOCAL ? '' : p.data })).id); const r = await call('ticket', { kind, text: body, photos: ids }); setList(r.list); setText(''); setPics([]); if (!LOCAL) toast('Обращение принято', 'good'); } catch { /* причина уже показана */ }
    setBusy(false);
  };
  return <Sheet title="Поддержка" tall cta={<button type="submit" form="sup" class="btn pri big" disabled={busy || (text.trim().length < 5 && !pics.length)}>Отправить</button>}><form id="sup" class="stack-v" onSubmit={send}>
    <Seg label="О чём" value={kind} onChange={setKind} options={KINDS} />
    <textarea class="ta" aria-label="Текст обращения" rows={5} maxLength={1000} placeholder={kind === 'bug' ? 'Что случилось и на каком экране' : kind === 'idea' ? 'Что добавить или изменить' : 'Ваш вопрос'} value={text} onInput={(e) => setText(e.target.value)} onPaste={(e) => { if (e.clipboardData.files.length) { e.preventDefault(); add(e.clipboardData.files); } }} />
    <div class="shots">{pics.map((p, i) => <span class="shot" key={p.mini}><img src={p.mini} alt={`Фото ${i + 1}`} /><button type="button" aria-label={`Убрать фото ${i + 1}`} onClick={() => setPics(pics.filter((x) => x !== p))}><X size={14} /></button></span>)}{pics.length < SHOTS && <button type="button" class="shadd" disabled={busy} onClick={() => pick.current.click()}><Plus size={22} /><span>{pics.length ? `${pics.length} из ${SHOTS}` : 'Фото'}</span></button>}<input ref={pick} type="file" accept="image/*" multiple hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} /></div>
    {LOCAL && <small class="mut">Это пробная версия: после нажатия выберите, кому отправить сообщение.</small>}
    {list.length > 0 && <section class="grp"><h2>Мои обращения</h2><div class="list">{list.map((t) => <div class="li tk" key={t.id}><span class="lt"><b>{KINDS.find((k) => k[0] === t.kind)[1]}</b>{t.text && <small>{t.text}</small>}{t.pics?.length > 0 && <span class="tpics">{t.pics.map((m) => <img key={m} src={m} alt="Фото из обращения" />)}</span>}</span><small class="mut">{new Date(t.ts).toLocaleDateString('ru', { day: 'numeric', month: 'short' })}</small></div>)}</div></section>}
  </form></Sheet>;
}
const COMBOS = [['Роял-флеш', [48, 44, 40, 36, 32]], ['Стрит-флеш', [29, 25, 21, 17, 13]], ['Каре', [40, 41, 42, 43, 9]], ['Фулл-хаус', [44, 45, 46, 20, 21]], ['Флеш', [49, 37, 29, 17, 5]], ['Стрит', [36, 33, 30, 27, 20]], ['Тройка', [28, 29, 30, 47, 8]], ['Две пары', [48, 49, 24, 26, 15]], ['Пара', [40, 42, 33, 19, 4]], ['Старшая карта', [48, 37, 30, 15, 4]]];
const ModePick = ({ value, onChange }) => <div class="mpick" role="radiogroup" aria-label="Режим">{Object.entries(S.info.modes).filter(([, m]) => !m.soon).map(([k, m]) => <button type="button" role="radio" key={k} data-m={k} aria-checked={value === k} onClick={() => onChange(k)}><ModeArt id={k} /><b>{nick(m.name)}</b></button>)}</div>;
function CreateTable() {
  const s = useS(), [d, setD] = useState({ mode: s.mode || 'silly', stake: affordable(s.info.stakes, s.stake, s.me.chips, (x) => x.buy), bots: true }), up = (k) => (v) => setD({ ...d, [k]: v }), st = s.info.stakes[d.stake];
  const buy = (x) => x.buy;
  return <Sheet title="Свой стол" cta={<button type="button" class="btn pri big" disabled={s.me.chips < buy(st)} onClick={() => run('create', d, (r) => { close(); if (!LOCAL) toast(`Код стола: ${r.code}`); })}>Открыть за {fmt(buy(st))}</button>}>
    <ModePick value={d.mode} onChange={up('mode')} /><Stakes value={d.stake} onChange={up('stake')} list={s.info.stakes} chips={s.me.chips} buy={buy} />
    {!LOCAL && <div class="list"><Switch icon={Bot} label="Свободные места займут боты" value={d.bots} onChange={up('bots')} /></div>}</Sheet>;
}
// Игра с ботами: фишки учебные, поэтому выбирать нужно только режим
function Train() {
  const s = useS(), [mode, setMode] = useState(() => (['classic', 'silly', 'short'].includes(s.mode) ? s.mode : 'classic')), [busy, setBusy] = useState(false);
  const go = () => { setBusy(true); call('train', { mode }).then(close, () => {}).finally(() => setBusy(false)); };
  return <Sheet title="С ботами" m="bots" bare cta={<button type="button" class="btn pri big" disabled={busy} onClick={go}>Играть</button>}>
    <div class="sit"><div class="sith"><h2>С ботами</h2><Crew /></div><ModePick value={mode} onChange={setMode} />
      <p class="trn">Фишки учебные, свои не потратите. Игра покажет, сколько у вас шансов</p></div></Sheet>;
}
// Билет турнира меняется вместе с настройками: сразу видно, за что играем
const Ticket = ({ d, me }) => { const fund = d.buy * d.size, P = prizesOf(fund, d.size, d.pay); return <div class="tick1" data-m={d.mode}><span class="tk1"><small>{nick(modeName(d.mode))}, {d.size} {plural(d.size, 'игрок', 'игрока', 'игроков')}</small><b>{d.name.trim() || `Турнир ${me.name}`}</b>{fund ? <ol>{P.map((p, i) => <li key={i}><Img n={`cup-${i + 1}`} /><Count v={p} /></li>)}</ol> : <em>На кубок, без фишек</em>}</span><span class="tk2"><strong>{minutes(d.size, d.stack, d.speed)}</strong><small>минут</small></span></div>; };
const tourName = (s) => SPEEDS[s]?.name;
function TourCreate() {
  const s = useS(), me = s.me, free = !me.plus, left = me.toursLeft, F = s.info.tourFree, [d, setD] = useState({ name: '', mode: 'silly', buy: me.chips < 500 ? 0 : 500, size: 6, stack: 3000, speed: 'fast', pay: 'top', bots: true }), up = (k) => (v) => setD({ ...d, [k]: v }), sp = SPEEDS[d.speed];
  return <Sheet title="Новый турнир" cta={free && !left && !me.tour ? <button type="button" class="btn pri big" onClick={() => open('plus')}>Снять ограничение с Plus</button> : <button type="button" class="btn pri big" disabled={!!me.tour} onClick={() => run('tourCreate', d, (r) => { close(); set({ tab: 'tours' }); if (!LOCAL) toast(`Код турнира: ${r.code}`); })}>{me.tour ? 'Вы уже в турнире' : 'Создать'}{!me.tour && d.buy > 0 && ` за ${fmt(d.buy)}`}</button>}>
    <Ticket d={d} me={me} />
    <ModePick value={d.mode} onChange={up('mode')} />
    <Row label="Игроков"><Seg label="Игроков" value={d.size} onChange={up('size')} options={[2, 4, 6, 12, 18].map((n) => [n, free && n > F.size ? <><Lock size={14} />{n}</> : n, free && n > F.size])} /></Row>
    <Row label="Взнос"><Seg label="Взнос" value={d.buy} onChange={up('buy')} options={[0, 500, 1000, 5000, 10000].map((n) => [n, n ? short(n) : 'Нет', n > me.chips])} /></Row>
    <Row label="Стек на старте"><Seg label="Стек на старте" value={d.stack} onChange={up('stack')} options={STACKS.map((n) => [n, fmt(n)])} /></Row>
    <Row label="Скорость"><Seg label="Скорость" value={d.speed} onChange={up('speed')} options={Object.entries(SPEEDS).map(([k, x]) => [k, x.name])} /><small class="mut">Ставки растут каждые {every(sp.level / 1000)}, на ход {sp.turn / 1000} секунд</small></Row>
    {d.size > 3 && d.buy > 0 && <Row label="Кто получит призы"><Seg label="Призы" value={d.pay} onChange={up('pay')} options={[['top', d.size > 6 ? 'Первые трое' : 'Первые двое'], ['one', 'Только победитель']]} /></Row>}
    <label class="inp"><input aria-label="Название" maxLength={24} placeholder="Название, если нужно" value={d.name} onInput={(e) => up('name')(e.target.value)} /></label>
    {!LOCAL && <div class="list"><Switch icon={Bot} label="Свободные места займут боты" value={d.bots} onChange={up('bots')} /></div>}
    {free && <button type="button" class="limit" onClick={() => open('plus')}><Art n="trophy" /><span><b>{left ? `Сегодня доступен ${left} турнир` : 'На сегодня турниры закончились'}</b>Без подписки {F.perDay} в день, до {F.size} игроков</span><Plus2 /></button>}</Sheet>;
}
function Join() {
  const [c, setC] = useState(''), go = (code) => run('join', { code }, (r) => { close(); if (r.tour) set({ tab: 'tours' }); });
  const inp = (e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 5); e.target.value = v; setC(v); if (v.length === 5) go(v); };
  return <Sheet title="Войти по коду"><form class="center" onSubmit={(e) => { e.preventDefault(); if (c.length === 5) go(c); }}><label class="code5"><input aria-label="Код из 5 цифр" inputMode="numeric" autocomplete="off" maxLength={5} value={c} onInput={inp} />{Array.from({ length: 5 }, (_, i) => <span class={i === c.length ? 'cur' : ''}>{c[i]}</span>)}</label><small class="mut">Код стола или турнира от друга</small></form></Sheet>;
}
// Первый вход: собираем свою игральную карту
// Имена только латиницей: русские буквы сами превращаются в английские прямо при вводе
const LAT = Object.fromEntries('а a б b в v г g д d е e ё yo ж zh з z и i й y к k л l м m н n о o п p р r с s т t у u ф f х h ц ts ч ch ш sh щ sch ы y э e ю yu я ya'.split(' ').reduce((o, x, i, A) => (i % 2 ? o : [...o, [x, A[i + 1]]]), []));
const latin = (t) => [...t].map((c) => { const l = c.toLowerCase(), r = LAT[l]; return r ? (c === l ? r : r[0].toUpperCase() + r.slice(1)) : c; }).join('').replace(/[^A-Za-z0-9 _-]/g, '').replace(/^[ _-]+/, '').slice(0, 14);
const NameIn = ({ value, onChange, hint, ...p }) => { const [hot, setHot] = useState(0); useEffect(() => { if (!hot) return; const t = setTimeout(() => setHot(0), 1600); return () => clearTimeout(t); }, [hot]); return <><input aria-label="Имя в игре" autocomplete="nickname" autocapitalize="words" autocorrect="off" spellcheck={false} value={value} {...p} onInput={(e) => { const v = e.target.value, x = latin(v); if (x !== v) { e.target.value = x; setHot(hot + 1); } onChange(x); }} />{hint && <small class={`nameh ${hot ? 'hot' : ''}`}>{hint}</small>}</>; };
export function Welcome() {
  const s = useS(), [n, setN] = useState(/^Player \d+$/.test(s.me.name) ? '' : s.me.name), [ava, setAva] = useState(s.me.ava), ok = n.trim().length > 1;
  return <main class="hi"><form id="who" onSubmit={(e) => { e.preventDefault(); run('prefs', { ava }); run('name', { name: n }); }}>
    <Logo />
    <PCard ava={ava} name={n} onFace={() => setAva((ava + 1) % AVAS)}><NameIn value={n} onChange={setN} placeholder="Your name" hint="Английские буквы и цифры" /></PCard>
    <button class="btn pri big" type="submit" disabled={!ok}>Начать игру</button>
    {LOCAL ? <small class="mut center">Пробная версия: соперники — боты, прогресс хранится в этом браузере</small> : <><Social />
    <button type="button" class="btn quiet" onClick={() => open('login')}>У меня есть аккаунт</button></>}
  </form></main>;
}
function Name() {
  const s = useS(), [n, setN] = useState(s.me.name), [got, setAva] = useState(null), k = s.me.mask, ava = got ?? s.me.own, h = k && Math.max(1, Math.ceil((k.till - Date.now()) / 3600e3));
  return <Sheet title="Карта игрока" cta={<button class="btn pri big" type="submit" form="who" disabled={n.trim().length < 2}>Сохранить</button>}><form id="who" class="stack-v" onSubmit={(e) => { e.preventDefault(); if (got !== null) run('prefs', { ava: got }, n === s.me.name ? close : undefined); else if (n === s.me.name) close(); if (n !== s.me.name) run('name', { name: n }, close); }}>
    <div class="center"><Hero ava={k && (k.ava < 0 || got === null) ? k.ava : ava} />{k && <small class="mut">{k.ava < 0 ? `Лицо проиграно: ${k.foe}. Вернётся через ${h} ч или после победы в дуэли` : `Трофей с дуэли: ${k.foe}, ещё ${h} ч`}</small>}</div>
    <div class="avas" role="radiogroup" aria-label="Аватар">{Array.from({ length: AVAS }, (_, i) => <button type="button" role="radio" aria-checked={i === ava} aria-label={`Аватар ${i + 1}`} onClick={() => setAva(i)}><Ava ava={i} s={48} /></button>)}</div>
    <label class="inp"><NameIn value={n} onChange={setN} placeholder="Name" hint="Английские буквы и цифры" /></label></form></Sheet>;
}
function Pass() { const [p, setP] = useState(''), s = useS(); return <Sheet title="Пароль"><form class="stack-v" onSubmit={(e) => { e.preventDefault(); run('password', { pass: p }, () => { close(); toast('Пароль сохранён', 'good'); }); }}><div class="center"><small class="mut">Имя «{s.me.name}» и этот пароль откроют аккаунт на другом устройстве</small></div><label class="inp"><input type="password" aria-label="Новый пароль" placeholder="Не короче 6 знаков" autocomplete="new-password" value={p} onInput={(e) => setP(e.target.value)} /></label><button class="btn pri big" disabled={p.length < 6} type="submit">Сохранить</button></form></Sheet>; }
function Login() { const [n, setN] = useState(''), [p, setP] = useState(''); return <Sheet title="Вход"><form class="stack-v" onSubmit={(e) => { e.preventDefault(); run('login', { name: n, pass: p }, () => { close(); sync(); }); }}><label class="inp"><input aria-label="Имя в игре" placeholder="Имя в игре" autocomplete="username" value={n} onInput={(e) => setN(e.target.value)} /></label><label class="inp"><input type="password" aria-label="Пароль" placeholder="Пароль" autocomplete="current-password" value={p} onInput={(e) => setP(e.target.value)} /></label><button class="btn pri big" type="submit" disabled={!n || !p}>Войти</button></form><Social /></Sheet>; }
// Выбор своих эмоций: не больше шести за столом
function Emotes() {
  const s = useS(), [list, setList] = useState(() => myReacts(s.me));
  const flip = (k) => { const l = list.includes(k) ? list.filter((x) => x !== k) : [...list, k]; if (!l.length || l.length > LIMIT) return; setList(l); run('prefs', { react: l.join(' ') }, null); };
  const group = (title, pic) => <div><h3>{title}</h3><div class="grid">{Object.keys(REACT).filter((k) => REACT[k][0].startsWith('e-') === pic).map((k) => <button type="button" key={k} aria-label={REACT[k][1]} aria-pressed={list.includes(k)} disabled={!list.includes(k) && list.length >= LIMIT} onClick={() => flip(k)}><Emo k={k} /></button>)}</div></div>;
  return <Sheet title="Мои эмоции"><div class="epick">{group('Обычные', false)}{group('Особые', true)}<small>Выбрано {list.length} из {LIMIT}. Чтобы взять другую, сначала уберите одну.</small></div></Sheet>;
}
const Meter = ({ t, v }) => <div class="meter"><span>{t}</span>{Array.from({ length: 5 }, (_, i) => <i class={i < v ? 'on' : ''} />)}</div>;
const Act = ({ i: I, t, off, onClick }) => <button type="button" class="act" disabled={off} onClick={onClick}><span><I size={26} /></span>{t}</button>;
// За столом любому можно бросить реакцию, она видна всем
const Quick = () => S.table && <div class="quickr"><small>Реакция за столом</small><div class="reacts">{myReacts(S.me).map((k) => <button type="button" key={k} aria-label={REACT[k][1]} onClick={() => { run('chat', { text: k }); close(); }}><Emo k={k} /></button>)}</div></div>;
function Player({ id, bot, f }) {
  const s = useS(), [p, setP] = useState(null), b = bot && s.info.bots.find((x) => x.id === bot);
  const load = () => call('profile', { id }).then(setP, close); useEffect(() => { if (id) load(); }, []);
  if (b) return <Sheet title={b.name}><div class="center"><Hero bot={b.id} /><span class="lvl">Бот</span><p>{b.about}</p></div>{b.style && <div class="meters"><Meter t="Доверчивость" v={b.style[0]} /><Meter t="Напор" v={b.style[1]} /><Meter t="Блеф" v={b.style[2]} /></div>}<Quick /><small class="mut note">С ботом нельзя дружить, переписываться и меняться фишками.</small></Sheet>;
  // Имя и лицо уже известны из списка, остальное приходит следом
  if (!p) return <Sheet title={f?.name || 'Игрок'} bare><Pcd p={{ name: 'Игрок', ava: 0, rank: '\u00a0', ...f }} on={f?.online ?? f?.on} /><div class="hold" /></Sheet>;
  const yes = p.friend === 'yes', can = s.table?.code || s.me.tour?.code;
  return <Sheet title={p.name} bare><Pcd p={p} on={p.online} />
    {p.friend !== 'me' && <div class="actrow">{yes ? <Act i={Check} t="В друзьях" off /> : p.friend === 'sent' ? <Act i={Check} t="Заявка ушла" off /> : <Act i={UserPlus} t={p.friend === 'in' ? 'Принять' : 'В друзья'} onClick={() => run('addFriend', { id }, load)} />}<Act i={Chat} t="Написать" off={!yes} onClick={() => openDm(p)} /><Act i={Gift} t="Фишки" off={!yes} onClick={() => openDm(p, true)} /><Act i={SpadeLine} t="Позвать" off={!yes} onClick={() => (can ? run('invite', { id }, () => toast('Приглашение отправлено', 'good')) : open('create'))} /></div>}
    {p.friend !== 'me' && !yes && <small class="mut center">Сообщения, фишки и приглашения откроются, когда вы станете друзьями</small>}
    <dl class="six">{[[fmt(p.hands), plural(p.hands, 'раздача', 'раздачи', 'раздач')], [`${pct(p.wins, p.hands)}%`, 'побед'], [fmt(p.tourWins), plural(p.tourWins, 'турнир', 'турнира', 'турниров')]].map(([v, t]) => <div key={t}><dd>{v}</dd><dt>{t}</dt></div>)}</dl>
    <Quick />{yes && <button type="button" class="btn quiet" onClick={() => run('delFriend', { id }, close)}><UserMinus size={22} />Убрать из друзей</button>}</Sheet>;
}
function Invite() {
  const s = useS(), code = s.table?.code || s.me.tour?.code, on = s.friends.list, [sent, setSent] = useState([]);
  return <Sheet title="Позвать друзей"><button type="button" class="bigcode" onClick={() => copy(code)}><span>{code}</span><small><Copy size={18} />Скопировать код</small></button>{on.length > 0 && <div class="list">{on.map((f) => <div class="li fr"><Ava {...f} s={48} on={f.online} /><span class="lt"><b>{f.name}</b><small>{f.where}</small></span>{sent.includes(f.id) ? <Done t="" /> : <button type="button" class="btn soft sm" onClick={() => run('invite', { id: f.id }, () => setSent([...sent, f.id]))}>Позвать</button>}</div>)}</div>}{!on.length && <small class="mut center">Друг вводит этот код на главном экране, кнопка с тремя точками</small>}</Sheet>;
}
const Combos = ({ list, cur = -1 }) => <ol class="combos">{list.map(([n, c], i) => <li key={n} class={i === cur ? 'cur' : ''}><span class="minis">{c.map((x) => <Card key={x} c={x} k="xs" />)}</span><b><i>{i + 1}</i>{n}</b></li>)}</ol>;
const Help = ({ back, mode }) => {
  const s = useS(), v = s.table, sh = mode === 'short' || v?.mode === 'short' || v?.rule?.id === 'short', list = COMBOS.slice(); if (sh) [list[3], list[4]] = [list[4], list[3]];
  const done = back && (() => set({ sheet: back }));
  if (HOW[mode]) return <Sheet title="Правила" m={mode} onClose={done}><Pages list={HOW[mode]} combos={<Combos list={list} />} /></Sheet>;
  // Нажали на свои карты: только список, и в нём подсвечено то, что уже собрано
  if (mode === 'mine') { const w = ((s.me.prefs.peek !== true && s.me.prefs.hint !== false && (v?.seats[v.you]?.combo || v?.hint)) || '').toLowerCase(); return <Sheet title="Комбинации"><Combos list={list} cur={w ? list.findIndex(([n]) => w.startsWith(n.toLowerCase().slice(0, 6))) : -1} /></Sheet>; }
  return <Sheet title={v ? 'Стол' : 'Комбинации'} onClose={done}>{v && <TablePick value={tableOf(s.me)} mode={v.mode} onChange={(b) => run('prefs', { bg: b })} />}{v?.tour?.duel && <div class="nowr"><DuelPic id={v.tour.duel} /><span><b>{duelOf(v.tour.duel).name}</b><small>{duelOf(v.tour.duel).text}</small></span></div>}{v?.rule && <div class="nowr"><RuleTile id={v.rule.id} s={64} /><span><b>{v.rule.name}</b><small>{v.rule.text}</small></span></div>}<Combos list={list} />{s.layout === 'desk' && <small class="mut keys"><kbd>F</kbd> Fold <kbd>C</kbd> Check или Call <kbd>R</kbd> Raise</small>}</Sheet>;
};
const Rules = ({ back }) => { const s = useS(), R = s.info.rules; return <Sheet title="Правила" m="silly" onClose={back && (() => set({ sheet: back }))}><Pages silly list={R.map((r) => [r.name, r.id, r.text])} won={s.me.stats.ruleIds || []} /></Sheet>; };
const Exit = () => { const t = S.table?.tour; return <Sheet title="Выйти?"><div class="center"><p>{t ? t.duel ? `Соперник заберёт банк${t.duel === 'face' ? ' и ваше лицо' : ''}.` : `Вы займёте ${t.left}-е место и не сможете вернуться.` : 'Поставленные фишки останутся в банке.'}</p></div><div class="pair"><button type="button" class="btn" onClick={() => { close(); run('leave'); }}>Выйти</button><button type="button" class="btn pri" onClick={close}>Остаться</button></div></Sheet>; };

export function Sheets() {
  const s = useS(), sh = s.sheet;
  if (s.tourEnd) return <TourEnd e={s.tourEnd} />;
  if (s.invite) { const i = s.invite, done = () => set({ invite: null }); return <Sheet title="Приглашение" onClose={done}><div class="center"><Fan id="classic" /><p><b>{i.from}</b> зовёт играть</p></div><div class="pair"><button type="button" class="btn" onClick={done}>Не сейчас</button><button type="button" class="btn pri" onClick={() => { run('join', { code: i.code }, (r) => { close(); if (r.tour) set({ tab: 'tours' }); }); done(); }}>Войти</button></div></Sheet>; }
  if (!sh) return null;
  const V = { rating: Rating, riddle: Riddle, ruleday: RuleDay, emotes: Emotes, duel: Duel, ranks: Ranks, sit: Sit, stat: Stat, wallet: Wallet, pack: Pack, plus: PlusSheet, ach: AchCard, item: Item, create: CreateTable, bots: Train, tourCreate: TourCreate, tourInfo: TourInfo, join: Join, name: Name, quit: Quit, erase: Erase, support: Support, pass: Pass, login: Login, player: Player, invite: Invite, help: Help, rules: Rules, exit: Exit, dm: Dm, add: AddFriend, chat: ChatSheet }[sh.k];
  return <V key={sh.k + (sh.id || '')} {...sh} />;
}
const ChatSheet = () => <Sheet title="Чат" tall><ChatBox /></Sheet>;
