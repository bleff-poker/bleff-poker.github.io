import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { UserPlus, Check, Users, Timer, Spade, Shuffle, Scissors, Trophy, Drama, PartyPopper, TrendingUp, Medal, Coins, Flame, ShieldCheck, House, Grid2x2, Gem, Dices, Crown, Gift, Star, Copy, ChartNoAxesColumn, Award, Palette, History, Settings as Cog, Pencil, Sun, Moon, SunMoon, Volume2, Lightbulb, KeyRound, LogIn, LogOut, Monitor, Smartphone, RotateCwSquare, Lock, User, ArrowUp, UserCheck, X, Turtle, Rabbit, Bot, Plus, MessageCircle, UserMinus, CalendarClock, Hand, Zap, Swords, Clover } from 'lucide-preact';
import { useS, S, set, run, call, fmt, toast, plural, sync, party } from './store.js';
import { Ava, AVAS, Bar, Card, CHIP, ChipPic, Coin, Done, Img, Li, Num, Ring, Row, RuleTile, Seg, Sheet, Stakes, Sum, Switch, Tile, open, close, short, useDrag } from './ui.jsx';
import { ChatBox, copy } from './table.jsx';

const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function useClock() { const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 1000); return () => clearInterval(i); }, []); }
const won = (r) => { party(); toast(`+${fmt(r.got)}`, 'coin'); };
const daily = () => run('daily', {}, won), refill = () => run('refill', {}, won);

export const MODE = {
  classic: { tag: 'Две карты и пять общих', m: [[Users, 'до 6'], [Timer, '20 с']] },
  silly: { tag: 'Новое правило каждую раздачу', m: [[Users, 'до 6'], [Shuffle, '13 правил']] },
  omaha: { tag: 'Четыре карты, играют две', m: [[Users, 'до 6'], [Spade, '4 карты']] },
  short: { tag: 'Колода от шестёрки до туза', m: [[Users, 'до 6'], [Scissors, '36 карт']] },
  blitz: { tag: 'Короткий стек, быстрый ход', m: [[Users, 'до 6'], [Timer, '8 с']] },
  duel: { tag: 'Один на один', m: [[Users, '2'], [Timer, '20 с']] },
};
const QI = { hands: [Spade, 'blu'], wins: [Trophy, 'yel'], bluff: [Drama, 'pur'], silly: [PartyPopper, 'pink'], combo: [TrendingUp, 'grn'], tour: [Medal, 'org'], big: [Coins, 'red'] };
const AI = { first: [Star, 'yel'], h100: [Flame, 'org'], h1000: [ShieldCheck, 'blu'], bluff25: [Drama, 'pur'], full: [House, 'grn'], quads: [Grid2x2, 'teal'], sf: [Gem, 'ind'], rules: [Dices, 'pink'], twin: [Trophy, 'org'], twin5: [Crown, 'red'], gift: [Gift, 'red'], rich: [Coins, 'gra'] };

// ---------- Играть ----------
function Modes({ mode }) {
  const s = useS(), ref = useRef(), t = useRef(0), ids = Object.keys(s.info.modes), flat = s.layout === 'desk';
  const to = (id, behavior = 'smooth') => { const el = ref.current, c = el?.children[ids.indexOf(id)]; if (c && S.layout !== 'desk') el.scrollTo({ left: c.offsetLeft - (el.clientWidth - c.offsetWidth) / 2, behavior }); };
  const near = () => { const el = ref.current, x = el.scrollLeft + el.clientWidth / 2; return ids.reduce((b, id, i) => { const c = el.children[i], d = Math.abs(c.offsetLeft + c.offsetWidth / 2 - x); return d < b[1] ? [id, d] : b; }, [mode, 1e9])[0]; };
  useLayoutEffect(() => to(mode, 'instant'), [s.layout, s.view]);
  useDrag(ref, () => to(near()));
  const pick = (id) => { set({ mode: id }); to(id); };
  const scroll = () => { clearTimeout(t.current); t.current = setTimeout(() => { if (S.layout === 'desk' || !ref.current) return; const id = near(); if (id !== S.mode) set({ mode: id }); }, 90); };
  return <section class="modes" aria-label="Режимы">
    <div class={flat ? 'mgrid' : 'rail'} ref={ref} onScroll={scroll} role="radiogroup" aria-label="Режим игры">{ids.map((id) => <button type="button" role="radio" aria-checked={mode === id} class={`mode g-${id}`} onClick={() => pick(id)}>
      <span class="meta">{MODE[id].m.map(([I, x]) => <i><I size={12} strokeWidth={2.4} />{x}</i>)}</span>
      <Img n={`m-${id}`} s={flat ? 104 : 132} /><b>{s.info.modes[id].name}</b><small>{MODE[id].tag}</small>
    </button>)}</div>
    {!flat && <div class="dots" aria-hidden="true">{ids.map((id) => <i class={id === mode ? 'on' : ''} />)}</div>}
  </section>;
}
export function Play() {
  const s = useS(), me = s.me, { stakes } = s.info, stake = s.stake || 0, [busy, setBusy] = useState(false), mode = s.mode || 'silly';
  const buy = (x) => (mode === 'blitz' ? x.blitz : x.buy), sum = buy(stakes[stake]);
  const go = () => { setBusy(true); call('quick', { mode, stake }).catch(() => {}).finally(() => setBusy(false)); };
  return <div class="page play">
    <Modes mode={mode} />
    <section class="start"><Stakes value={stake} onChange={(v) => set({ stake: v })} list={stakes} chips={me.chips} buy={buy} />
      <button type="button" class="btn pri big" disabled={busy || me.chips < sum} onClick={go}>Играть <i class="sep" /><Coin s={20} /><b>{fmt(sum)}</b></button></section>
    <div class="quick">{[['stack', 'Свой стол', () => open('create')], ['key', 'По коду', () => open('join')], ['cup', 'Турнир', () => open('tourCreate')], ['m-silly', 'Правила', () => open('rules')]].map(([n, t, f]) => <button type="button" onClick={f}><Img n={n} s={42} /><span>{t}</span></button>)}</div>
    <div class="aside">
      {me.refill.ok && <section class="card-l gift"><Img n="stack" s={50} /><span class="lt"><b>Фишки кончились</b><small>2 000 каждый час</small></span><button type="button" class="btn pri sm" disabled={me.refill.inMs > 0} onClick={refill}>{me.refill.inMs > 0 ? `${Math.ceil(me.refill.inMs / 60000)} мин` : 'Взять'}</button></section>}
      {me.daily.ready && <section class="card-l gift"><Img n="gift" s={50} /><span class="lt"><b>Бонус дня</b><Days /></span><button type="button" class="btn pri sm" onClick={daily}>+{fmt(me.daily.list[me.daily.streak % 7])}</button></section>}
      <Quests />
    </div>
  </div>;
}
const Days = () => { const d = S.me.daily, k = d.streak % 7; return <span class="days" aria-label={`День ${k + 1} из 7`}>{d.list.map((_, i) => <i class={i < k ? 'was' : i === k && d.ready ? 'now' : ''} />)}</span>; };
const Quests = () => <section class="grp"><h2>Задания</h2><div class="list">{S.me.quests.map((q) => { const [I, c] = QI[q.id] || [Star, 'gry'], ok = q.n >= q.need; return <div class="li quest"><Tile i={I} c={c} /><span class="lt"><b>{q.text}</b><span class="prog"><Bar v={q.n} n={q.need} /><small>{q.n}/{q.need}</small></span></span>{q.got ? <Done t="" /> : ok ? <button type="button" class="btn pri sm" onClick={() => run('quest', { id: q.id }, won)}>+{fmt(q.prize)}</button> : <Sum v={q.prize} />}</div>; })}</div></section>;

function Earn() {
  const s = useS(), me = s.me, d = me.daily, k = d.streak % 7, n = me.ach.filter((a) => a.n >= a.need && !a.got).length;
  return <Sheet title="Фишки"><div class="purse"><Img n="stack" s={76} /><strong><Num v={me.chips} /></strong>{me.onTable > 0 && <small>и ещё {fmt(me.onTable)} за столом</small>}</div>
    <div class="week">{d.list.map((p, i) => <span class={i < k || (!d.ready && i === (d.streak - 1) % 7 && i < k) ? 'was' : i === k && d.ready ? 'now' : ''}><small>{i + 1}</small>{i < k ? <Check size={20} strokeWidth={3} /> : i === 6 ? <Img n="gift" s={26} /> : <Coin s={24} />}<b>{short(p)}</b></span>)}</div>
    <button type="button" class="btn pri big" disabled={!d.ready} onClick={daily}>{d.ready ? <>Забрать <Coin s={19} /><b>{fmt(d.list[k])}</b></> : <>Завтра <Coin s={19} /><b>{fmt(d.list[k])}</b></>}</button>
    {me.refill.ok && <div class="list"><Li pic={<Img n="stack" s={34} />} title="Помощь новичку" sub="2 000 раз в час" end={<button type="button" class="btn pri sm" disabled={me.refill.inMs > 0} onClick={refill}>{me.refill.inMs > 0 ? `${Math.ceil(me.refill.inMs / 60000)} мин` : 'Взять'}</button>} /></div>}
    <Quests />
    <div class="list"><Li icon={Award} c="yel" title="Награды" end={n > 0 ? <span class="badge">{n}</span> : `${me.ach.filter((a) => a.got).length}/${me.ach.length}`} onClick={() => { close(); set({ tab: 'me', sub: 'ach' }); }} /><Li icon={Trophy} c="org" title="Турниры" onClick={() => { close(); set({ tab: 'tours' }); }} /></div>
  </Sheet>;
}

// ---------- Турниры ----------
const Prizes = ({ list }) => <span class="prizes">{list.map((p, i) => <i><em class={`med m${i + 1}`}>{i + 1}</em>{fmt(p)}</i>)}</span>;
export function Tours() {
  const s = useS(), T = s.tours, my = s.me.tour, f = T.free; useClock();
  const ms = (c) => c.startIn - (performance.now() - S.toursAt);
  const act = (c, k = 'sm') => (c.in ? <button type="button" class={`btn ${k}`} onClick={() => run('tourLeave')}>Отменить</button> : <button type="button" class={`btn ${k === 'big' ? 'white big' : 'get sm'}`} disabled={!!my || s.me.chips < c.buy} onClick={() => run('tourJoin', { id: c.id })}>{c.buy ? <><Coin s={15} />{fmt(c.buy)}</> : 'Записаться'}</button>);
  return <div class="page tours">
    <section class={`hero g-${f.mode}`}><Img n="cup" s={128} /><span class="meta"><i><Users size={12} strokeWidth={2.4} />{f.count}/{f.size}</i><i>{f.modeName}</i></span><small>Бесплатный турнир</small><h2><Coin s={26} />{fmt(f.fund)}</h2><Prizes list={f.prizes} /><div class="when"><span class="count"><CalendarClock size={16} strokeWidth={2.2} />{clock(ms(f))}</span>{act(f, 'big')}</div></section>
    <div class="cols"><section class="grp"><h2>Быстрые</h2><div class="list">{T.quick.map((c, i) => <div class="li"><ChipPic c={CHIP[i + 1]} s={38} /><span class="lt"><b class="pz"><em class="med m1">1</em>{fmt(c.prizes[0])}<em class="med m2">2</em>{fmt(c.prizes[1])}</b><small>{c.in ? <span class="go">{c.startIn ? `Старт через ${clock(ms(c))}` : 'Ждём начала'}</span> : <><Users size={12} strokeWidth={2.4} /> 6 игроков, старт сразу</>}</small></span>{act(c)}</div>)}</div></section>
      <section class="grp"><h2>С друзьями</h2>{T.own.length > 0 && <div class="list own">{T.own.map((c) => <div class="own1"><div class="li"><Img n={`m-${c.mode}`} s={38} /><span class="lt"><b>{c.name}</b><small><Users size={12} strokeWidth={2.4} /> {c.count}/{c.size} · {c.modeName}</small></span>{act(c)}</div>{c.in && <div class="pair"><button type="button" class="btn sm" onClick={() => copy(c.code)}><Copy size={15} />{c.code}</button><button type="button" class="btn sm" onClick={() => open('invite')}><UserPlus size={15} />Позвать</button>{c.host && <button type="button" class="btn pri sm" onClick={() => run('tourStart')}>Начать</button>}</div>}</div>)}</div>}
        <div class="duo"><button type="button" disabled={!!my} onClick={() => open('tourCreate')}><Img n="crown" s={46} /><span>Создать</span></button><button type="button" onClick={() => open('join')}><Img n="key" s={46} /><span>По коду</span></button></div></section></div>
  </div>;
}

// ---------- Друзья ----------
export function Friends() {
  const s = useS(), F = s.friends, [name, setName] = useState(''), [top, setTop] = useState(null), [scope, setScope] = useState('friends');
  useEffect(() => { call('top', { scope }, true).then(setTop, () => {}); }, [scope, F.list.length]);
  const add = (e) => { e.preventDefault(); if (name.trim()) run('addFriend', { name }, (r) => { toast(`Заявка отправлена: ${r.name}`, 'good'); setName(''); }); };
  const none = !F.list.length && !F.incoming.length && !F.outgoing.length, pod = top?.length >= 3 ? [top[1], top[0], top[2]] : null, rest = top?.slice(pod ? 3 : 0) || [];
  return <div class="page friends"><div class="cols"><div>
    <form class="field-ic" onSubmit={add}><UserPlus size={17} /><input aria-label="Имя игрока" placeholder="Добавить по имени" maxLength={14} value={name} onInput={(e) => setName(e.target.value)} />{name.trim() && <button class="ic pri" type="submit" aria-label="Отправить заявку"><Plus size={17} strokeWidth={2.8} /></button>}</form>
    {F.incoming.length > 0 && <div class="list">{F.incoming.map((f) => <div class="li"><Ava {...f} /><span class="lt"><b>{f.name}</b><small>хочет в друзья</small></span><button type="button" class="ic" aria-label={`Отклонить: ${f.name}`} onClick={() => run('delFriend', { id: f.id })}><X size={17} strokeWidth={2.6} /></button><button type="button" class="ic pri" aria-label={`Принять: ${f.name}`} onClick={() => run('addFriend', { id: f.id })}><Check size={17} strokeWidth={2.8} /></button></div>)}</div>}
    {(F.list.length > 0 || F.outgoing.length > 0) && <div class="list">{F.list.map((f) => <div class="li two"><button type="button" class="fmain" onClick={() => openDm(f)}><Ava {...f} on={f.online} /><span class="lt"><b>{f.name}</b><small>{f.where}</small></span>{f.unread > 0 && <span class="badge">{f.unread}</span>}</button>{f.canJoin && !s.table ? <button type="button" class="btn get sm" onClick={() => run('joinFriend', { id: f.id })}>Подсесть</button> : <button type="button" class="ic" aria-label={`Написать: ${f.name}`} onClick={() => openDm(f)}><MessageCircle size={17} /></button>}</div>)}
      {F.outgoing.map((f) => <div class="li dimmed"><Ava {...f} /><span class="lt"><b>{f.name}</b><small>ещё не ответил</small></span><button type="button" class="ic" aria-label={`Отозвать заявку: ${f.name}`} onClick={() => run('delFriend', { id: f.id })}><X size={17} strokeWidth={2.6} /></button></div>)}</div>}
    {none && <div class="none"><span class="trio"><Ava ava={(s.me.ava + 4) % AVAS} s={52} /><Ava ava={s.me.ava} s={68} /><Ava ava={(s.me.ava + 7) % AVAS} s={52} /></span><b>Играйте со своими</b><small>Пусть друг добавит вас по имени</small><button type="button" class="btn sm" onClick={() => copy(s.me.name, 'Имя')}><Copy size={15} />{s.me.name}</button></div>}
  </div><section class="grp top"><h2>Неделя</h2><Seg label="Рейтинг" value={scope} onChange={setScope} options={[['friends', 'Друзья'], ['all', 'Все']]} />
    {pod && <div class="podium">{pod.map((p, i) => <button type="button" class={`p${[2, 1, 3][i]}`} onClick={() => open('player', { id: p.id })}>{i === 1 && <Img n="crown" s={30} />}<Ava {...p} s={i === 1 ? 64 : 50} /><b>{p.name}</b><Num v={p.n} sign /><i>{[2, 1, 3][i]}</i></button>)}</div>}
    {rest.length > 0 && <div class="list">{rest.map((p, i) => <button type="button" class={`li ${p.me ? 'me' : ''}`} onClick={() => open('player', { id: p.id })}><span class="pos">{i + (pod ? 4 : 1)}</span><Ava {...p} s={32} /><span class="lt"><b>{p.name}</b></span><Num v={p.n} sign class="end" /></button>)}</div>}
    {top && !top.length && <div class="none"><Img n="crown" s={56} /><small>На этой неделе ещё никто не играл</small></div>}
  </section></div></div>;
}
export const openDm = (f) => { set({ dm: { id: f.id, name: f.name, ava: f.ava, on: f.online, list: [] }, sheet: { k: 'dm' } }); call('dms', { id: f.id }, true).then((list) => S.dm?.id === f.id && set({ dm: { ...S.dm, list } }), () => {}); };
function Dm() {
  const s = useS(), d = s.dm, [text, setText] = useState(''), [gift, setGift] = useState(false), [sum, setSum] = useState(1000);
  if (!d) return null;
  const send = (e) => { e.preventDefault(); if (text.trim()) run('dm', { id: d.id, text }, () => setText('')); };
  const max = Math.min(s.me.chips, s.me.giftLeft), can = s.table?.code || s.me.tour?.code;
  const foot = gift ? <div class="giftbox"><div class="stakes">{[500, 1000, 5000, 10000].map((n, i) => <button type="button" aria-pressed={sum === n} disabled={n > max} onClick={() => setSum(n)}><ChipPic c={CHIP[i]} /><span>{fmt(n)}</span></button>)}</div><small class="mut">Сегодня можно передать ещё {fmt(max)}</small><div class="pair"><button type="button" class="btn" onClick={() => setGift(false)}>Назад</button><button type="button" class="btn pri" disabled={sum > max} onClick={() => run('gift', { id: d.id, amount: sum }, () => { setGift(false); party(); })}><Gift size={18} />{fmt(sum)}</button></div></div>
    : <form class="compose" onSubmit={send}><button type="button" class="ic" aria-label="Передать фишки" onClick={() => setGift(true)}><Gift size={18} /></button>{can && <button type="button" class="ic" aria-label="Позвать к себе" onClick={() => run('invite', { id: d.id })}><UserPlus size={18} /></button>}<input aria-label="Сообщение" placeholder="Сообщение" maxLength={300} value={text} onInput={(e) => setText(e.target.value)} /><button class="ic pri" type="submit" aria-label="Отправить" disabled={!text.trim()}><ArrowUp size={18} strokeWidth={2.8} /></button></form>;
  return <Sheet title={d.name} tall cta={foot} left={<button type="button" class="avbtn" aria-label="Профиль" onClick={() => open('player', { id: d.id })}><Ava ava={d.ava} s={32} on={d.on} /></button>}>
    <div class="msgs dm">{d.list.length ? d.list.slice().reverse().map((m) => <p key={m.id} class={`${m.a === s.me.id ? 'my' : ''} ${m.chips ? 'gift' : ''}`}>{m.chips ? <><Img n="gift" s={34} /><Num v={m.chips} /></> : m.text}{m.code && m.a !== s.me.id && <button type="button" class="btn sm" onClick={() => run('join', { code: m.code }, () => close())}>Войти · {m.code}</button>}</p>) : <div class="none"><Ava ava={d.ava} s={64} /><small>Напишите первым</small></div>}</div>
  </Sheet>;
}

// ---------- Кабинет ----------
export const SUBS = { stats: 'Статистика', ach: 'Награды', shop: 'Карты', hist: 'История', set: 'Настройки' };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export function Cabinet() {
  const s = useS(), me = s.me, st = me.stats, desk = s.layout === 'desk', sub = s.sub || (desk ? 'stats' : null), n = me.ach.filter((a) => a.n >= a.need && !a.got).length;
  const go = (k) => () => set({ sub: k, dir: 'in' });
  const root = <div class="cabroot">
    <section class="prof"><button type="button" class="pic" aria-label="Изменить имя и аватар" onClick={() => open('name')}><Ava ava={me.ava} s={84} ring={me.xp / me.xpNeed} /><i class="pen"><Pencil size={13} strokeWidth={2.6} /></i></button><h2>{me.name}</h2><span class="lvl"><Star size={12} fill="currentColor" />Уровень {me.level}<em>{me.xp}/{me.xpNeed}</em></span></section>
    <div class="trip"><button type="button" onClick={go('hist')}><Hand size={18} /><b>{fmt(st.hands)}</b><small>раздач</small></button><button type="button" onClick={go('stats')}><Trophy size={18} /><b>{pct(st.wins, st.hands)}%</b><small>побед</small></button><button type="button" onClick={go('stats')}><TrendingUp size={18} /><b>{st.net > 0 ? '+' : ''}{short(st.net)}</b><small>итог</small></button></div>
    <nav class="list menu" aria-label="Кабинет">{[['stats', ChartNoAxesColumn, 'blu'], ['ach', Award, 'yel', n > 0 ? <span class="badge">{n}</span> : `${me.ach.filter((a) => a.got).length}/${me.ach.length}`], ['shop', Palette, 'pur'], ['hist', History, 'grn'], ['set', Cog, 'gry']].map(([k, I, c, e]) => <Li icon={I} c={c} title={SUBS[k]} end={e} onClick={go(k)} class={desk && sub === k ? 'on' : ''} />)}</nav>
  </div>;
  const P = sub && { stats: Stats, ach: Achs, shop: Shop, hist: Hist, set: Settings }[sub];
  if (desk) return <div class="page cabdesk">{root}<section class="cabsub" key={sub}><h2 class="big">{SUBS[sub]}</h2><P /></section></div>;
  return <div class={`page cab ${sub ? 'push' : s.dir === 'out' ? 'pop' : ''}`} key={sub || 'root'}>{sub ? <P /> : root}</div>;
}
function Stats() {
  const st = S.me.stats;
  return <div class="stack-v"><section class="card-l bestc">{st.best ? <><div class="hand">{st.best.cards.map((c) => <Card c={c} k="md" />)}</div><small>Лучшая комбинация</small><b>{st.best.name}</b></> : <><div class="hand ghost">{[48, 44, 40, 36, 32].map((c) => <Card c={c} k="md" />)}</div><small>Здесь будет ваша лучшая комбинация</small></>}</section>
    <div class="duo stat"><div><Ring v={pct(st.wins, st.hands) / 100}>{pct(st.wins, st.hands)}%</Ring><span>Выиграно</span></div><div><Ring v={pct(st.showWins, st.shows) / 100}>{pct(st.showWins, st.shows)}%</Ring><span>На вскрытии</span></div></div>
    <div class="list"><Li icon={Spade} c="blu" title="Раздач" end={fmt(st.hands)} /><Li icon={Drama} c="pur" title="Без вскрытия" end={fmt(st.bluff)} /><Li icon={Coins} c="yel" title="Крупнейший банк" end={fmt(st.bigpot)} /><Li icon={TrendingUp} c="grn" title="Итог" end={<Num v={st.net} sign />} /><Li icon={Trophy} c="org" title="Турниров" end={fmt(st.tours)} /><Li icon={Crown} c="red" title="Первых мест" end={fmt(st.tourWins)} /></div></div>;
}
const Achs = () => <div class="badges">{S.me.ach.map((a) => { const [I, c] = AI[a.id] || [Star, 'gry'], ok = a.n >= a.need; return <button type="button" class={a.got ? 'got' : ok ? 'ok' : 'no'} onClick={() => open('ach', { id: a.id })}><Ring v={a.n / a.need} s={62}><Tile i={I} c={c} s={22} /></Ring><b>{a.name}</b>{ok && !a.got && <i class="dot" />}</button>; })}</div>;
function AchCard({ id }) {
  const s = useS(), a = s.me.ach.find((x) => x.id === id), [I, c] = AI[id] || [Star, 'gry'], ok = a.n >= a.need;
  return <Sheet title={a.name}><div class="center"><Ring v={a.n / a.need} s={112}><Tile i={I} c={c} s={40} /></Ring><p>{a.text}</p>{a.need > 1 && <small class="mut">{fmt(a.n)} из {fmt(a.need)}</small>}</div>{a.got ? <p class="center"><Done /></p> : <button type="button" class="btn pri big" disabled={!ok} onClick={() => run('achieve', { id }, (r) => { won(r); close(); })}>{ok ? 'Забрать' : 'Приз'} <Coin s={19} /><b>{fmt(a.prize)}</b></button>}</Sheet>;
}
const good = (id, big) => { const [k, v] = id.split(':'); return k === 'back' ? <Card c={-1} back={v} k={big ? 'xl' : 'md'} /> : <span class={`f-${v}`}><Card c={41} k={big ? 'xl' : 'md'} /></span>; };
function Shop() {
  const s = useS(), me = s.me;
  return <div class="stack-v shop">{[['back', 'Рубашка'], ['face', 'Лицо']].map(([k, t]) => <section class="grp"><h2>{t}</h2><div class="goods">{Object.entries(s.info.shop).filter(([id]) => id.startsWith(k)).map(([id, it]) => { const own = me.items.includes(id), on = me[k] === id.split(':')[1]; return <button type="button" class={on ? 'on' : ''} aria-pressed={on} onClick={() => (own ? run('buy', { id }) : open('item', { id }))}>{good(id)}<b>{it.name}</b>{on ? <Done t="" /> : own ? <small>Ваша</small> : <Sum v={it.price} s={13} />}</button>; })}</div></section>)}</div>;
}
function Item({ id }) { const s = useS(), it = s.info.shop[id], no = s.me.chips < it.price; return <Sheet title={it.name}><div class="center show">{good(id, true)}</div><button type="button" class="btn pri big" disabled={no} onClick={() => run('buy', { id }, () => { close(); party(); })}>{no ? 'Не хватает фишек' : 'Купить'} <Coin s={19} /><b>{fmt(it.price)}</b></button></Sheet>; }
function Hist() {
  const s = useS(), [h, setH] = useState(null);
  useEffect(() => { call('history', {}, true).then(setH, () => {}); }, [s.me.chips]);
  const dayOf = (t) => { const d = new Date(t).toDateString(), n = Date.now(); return d === new Date(n).toDateString() ? 'Сегодня' : d === new Date(n - 864e5).toDateString() ? 'Вчера' : new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
  const g = []; h?.forEach((x) => { const d = dayOf(x.ts); if (g.at(-1)?.[0] !== d) g.push([d, []]); g.at(-1)[1].push(x); });
  if (h && !h.length) return <div class="none"><Img n="m-classic" s={90} /><b>Пока пусто</b><small>Сыграйте первую раздачу</small><button type="button" class="btn pri sm" onClick={() => set({ tab: 'play', sub: null })}>Играть</button></div>;
  return <div class="stack-v">{g.map(([d, l]) => <section class="grp"><h2>{d}</h2><div class="list hist">{l.map((x) => <div class="li"><span class="minis">{x.cards.slice(0, 4).map((c) => <Card c={c} k="xs" />)}</span><span class="lt"><b>{x.title}</b><small>{x.note}</small></span><Num v={x.delta} sign class={`end ${x.delta > 0 ? 'plus' : ''}`} /></div>)}</div></section>)}</div>;
}
function Settings() {
  const s = useS(), p = s.me.prefs, up = (d) => run('prefs', d);
  return <div class="stack-v sets">
    <section class="grp"><h2>Вид</h2><Seg label="Тема" value={p.theme || 'auto'} onChange={(v) => up({ theme: v })} options={[['light', <><Sun size={16} />Светлая</>], ['dark', <><Moon size={16} />Тёмная</>], ['auto', <><SunMoon size={16} />Авто</>]]} />
      {s.big ? <Seg label="Экран" value={s.view} onChange={(v) => set({ view: v })} options={[['auto', <><Monitor size={16} />Компьютер</>], ['port', <><Smartphone size={16} />Телефон</>], ['land', <><Smartphone size={16} class="side90" />Боком</>]]} /> : <Seg label="Экран" value={s.rot} onChange={(v) => set({ rot: v })} options={[[false, <><Smartphone size={16} />Как держу</>], [true, <><RotateCwSquare size={16} />Повернуть</>]]} />}</section>
    <section class="grp"><h2>Игра</h2><div class="list"><Switch icon={Volume2} c="red" label="Звук" value={p.sound !== false} onChange={(v) => up({ sound: v })} /><Switch icon={Clover} c="grn" label="Четыре цвета мастей" value={p.four} onChange={(v) => up({ four: v })} /><Switch icon={Lightbulb} c="yel" label="Подсказывать комбинацию" value={p.hint !== false} onChange={(v) => up({ hint: v })} /></div></section>
    <section class="grp"><h2>Аккаунт</h2><div class="list"><Li icon={User} c="blu" title="Имя и аватар" onClick={() => open('name')} /><Li icon={KeyRound} c="gra" title="Пароль" end={s.me.hasPass ? 'Задан' : 'Не задан'} onClick={() => open('pass')} /><Li icon={LogIn} c="ind" title="Войти в другой" onClick={() => open('login')} />{s.me.hasPass && <Li icon={LogOut} c="red" title="Выйти" danger onClick={() => run('logout', {}, sync)} />}</div><small class="mut note">{s.me.hasPass ? 'Вход с любого устройства по имени и паролю. ' : 'С паролем можно войти с другого устройства. '}Фишки игровые, на деньги не меняются.</small></section>
  </div>;
}

// ---------- Окна ----------
const COMBOS = [['Роял-флеш', [48, 44, 40, 36, 32]], ['Стрит-флеш', [29, 25, 21, 17, 13]], ['Каре', [40, 41, 42, 43, 9]], ['Фулл-хаус', [44, 45, 46, 20, 21]], ['Флеш', [49, 37, 29, 17, 5]], ['Стрит', [36, 33, 30, 27, 20]], ['Тройка', [28, 29, 30, 47, 8]], ['Две пары', [48, 49, 24, 26, 15]], ['Пара', [40, 42, 33, 19, 4]], ['Старшая карта', [48, 37, 30, 15, 4]]];
const ModePick = ({ value, onChange, skip }) => { const ref = useRef(); useDrag(ref); return <div class="mpick" role="radiogroup" aria-label="Режим" ref={ref}>{Object.entries(S.info.modes).filter(([k]) => k !== skip).map(([k, m]) => <button type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)}><span class={`g-${k}`}><Img n={`m-${k}`} s={46} /></span>{m.name.replace('Короткая колода', 'Короткая')}</button>)}</div>; };
function CreateTable() {
  const s = useS(), [d, setD] = useState({ mode: s.mode || 'silly', stake: s.stake || 0, bots: 3, level: 'normal' }), up = (k) => (v) => setD({ ...d, [k]: v }), st = s.info.stakes[d.stake], max = d.mode === 'duel' ? 1 : 5;
  const buy = (x) => (d.mode === 'blitz' ? x.blitz : x.buy), bots = Math.min(d.bots, max);
  return <Sheet title="Свой стол" cta={<button type="button" class="btn pri big" disabled={s.me.chips < buy(st)} onClick={() => run('create', { ...d, bots }, (r) => { close(); toast(`Код стола: ${r.code}`); })}>Открыть <i class="sep" /><Coin s={20} /><b>{fmt(buy(st))}</b></button>}>
    <ModePick value={d.mode} onChange={up('mode')} /><Stakes value={d.stake} onChange={up('stake')} list={s.info.stakes} chips={s.me.chips} buy={buy} />
    <Row label={bots ? `Боты: ${bots}` : 'Без ботов, только друзья'}><div class="slots" role="group" aria-label="Число ботов">{Array.from({ length: max }, (_, i) => <button type="button" class={i < bots ? 'on' : ''} aria-label={`Ботов: ${i + 1}`} aria-pressed={i < bots} onClick={() => up('bots')(bots === i + 1 ? i : i + 1)}>{i < bots ? <Bot size={21} /> : <Plus size={19} />}</button>)}</div></Row>
    {bots > 0 && <Seg label="Сила ботов" value={d.level} onChange={up('level')} options={[['easy', <><Turtle size={16} />Слабые</>], ['normal', <><Rabbit size={16} />Средние</>], ['hard', <><Flame size={16} />Сильные</>]]} />}</Sheet>;
}
function TourCreate() {
  const s = useS(), [d, setD] = useState({ name: '', mode: 'silly', buy: 500, size: 6, speed: 'fast', bots: true }), up = (k) => (v) => setD({ ...d, [k]: v });
  return <Sheet title="Новый турнир" cta={<button type="button" class="btn pri big" disabled={!!s.me.tour} onClick={() => run('tourCreate', d, (r) => { close(); set({ tab: 'tours' }); toast(`Код турнира: ${r.code}`); })}>{s.me.tour ? 'Вы уже в турнире' : 'Создать'}{!s.me.tour && d.buy > 0 && <><i class="sep" /><Coin s={20} /><b>{fmt(d.buy)}</b></>}</button>}>
    <ModePick value={d.mode} onChange={up('mode')} skip="duel" />
    <label class="field-ic"><Pencil size={16} /><input aria-label="Название" maxLength={24} placeholder={`Турнир ${s.me.name}`} value={d.name} onInput={(e) => up('name')(e.target.value)} /></label>
    <Row label="Игроков"><Seg label="Игроков" value={d.size} onChange={up('size')} options={[2, 4, 6, 12, 18].map((n) => [n, n])} /></Row>
    <Row label="Взнос"><Seg label="Взнос" value={d.buy} onChange={up('buy')} options={[0, 500, 1000, 5000, 10000].map((n) => [n, n ? short(n) : 'Нет', n > s.me.chips])} /></Row>
    <Row label="Блайнды растут каждые"><Seg label="Рост блайндов" value={d.speed} onChange={up('speed')} options={[['fast', <><Zap size={15} />1,5 мин</>], ['normal', <><Timer size={15} />3,5 мин</>]]} /></Row>
    <div class="list"><Switch icon={Bot} c="ind" label="Добрать ботами" value={d.bots} onChange={up('bots')} /></div></Sheet>;
}
function Join() {
  const [c, setC] = useState(''), go = (code) => run('join', { code }, (r) => { close(); if (r.tour) set({ tab: 'tours' }); });
  const inp = (e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 5); e.target.value = v; setC(v); if (v.length === 5) go(v); };
  return <Sheet title="Войти по коду"><form class="center" onSubmit={(e) => { e.preventDefault(); if (c.length === 5) go(c); }}><Img n="key" s={84} /><label class="code5"><input aria-label="Код из 5 цифр" inputMode="numeric" autocomplete="off" maxLength={5} value={c} onInput={inp} />{Array.from({ length: 5 }, (_, i) => <span class={i === c.length ? 'cur' : ''}>{c[i]}</span>)}</label><small class="mut">Код стола или турнира от друга</small></form></Sheet>;
}
function Name({ first }) {
  const s = useS(), [n, setN] = useState(first ? '' : s.me.name), [ava, setAva] = useState(s.me.ava), done = () => first || close();
  return <Sheet title={first ? 'Кто вы?' : 'Профиль'} cta={<button class="btn pri big" type="submit" form="who" disabled={n.trim().length < 2}>{first ? <>Начать <i class="sep" /><Coin s={20} /><b>10 000</b></> : 'Сохранить'}</button>} onClose={first ? () => run('name', { name: s.me.name }) : close}><form id="who" class="stack-v" onSubmit={(e) => { e.preventDefault(); if (ava !== s.me.ava) run('prefs', { ava }); run('name', { name: n }, done); }}>
    <div class="center"><Ava key={ava} ava={ava} s={96} class="pop face-big" /></div>
    <div class="avas" role="radiogroup" aria-label="Аватар">{Array.from({ length: AVAS }, (_, i) => <button type="button" role="radio" aria-checked={i === ava} aria-label={`Аватар ${i + 1}`} onClick={() => setAva(i)}><Ava ava={i} s={44} /></button>)}</div>
    <label class="field-ic"><User size={17} /><input aria-label="Имя в игре" maxLength={14} autocomplete="nickname" value={n} placeholder="Имя, от 2 до 14 знаков" onInput={(e) => setN(e.target.value)} /></label>
    {first && <button type="button" class="btn quiet" onClick={() => open('login')}>У меня есть аккаунт</button>}</form></Sheet>;
}
function Pass() { const [p, setP] = useState(''), s = useS(); return <Sheet title="Пароль"><form class="stack-v" onSubmit={(e) => { e.preventDefault(); run('password', { pass: p }, () => { close(); toast('Пароль сохранён', 'good'); }); }}><div class="center"><Img n="key" s={76} /><small class="mut">Имя «{s.me.name}» и этот пароль откроют аккаунт на другом устройстве</small></div><label class="field-ic"><Lock size={17} /><input type="password" aria-label="Новый пароль" placeholder="Не короче 6 знаков" autocomplete="new-password" value={p} onInput={(e) => setP(e.target.value)} /></label><button class="btn pri big" disabled={p.length < 6} type="submit">Сохранить</button></form></Sheet>; }
function Login() { const [n, setN] = useState(''), [p, setP] = useState(''); return <Sheet title="Вход"><form class="stack-v" onSubmit={(e) => { e.preventDefault(); run('login', { name: n, pass: p }, () => { close(); sync(); }); }}><label class="field-ic"><User size={17} /><input aria-label="Имя в игре" placeholder="Имя в игре" autocomplete="username" value={n} onInput={(e) => setN(e.target.value)} /></label><label class="field-ic"><Lock size={17} /><input type="password" aria-label="Пароль" placeholder="Пароль" autocomplete="current-password" value={p} onInput={(e) => setP(e.target.value)} /></label><button class="btn pri big" type="submit" disabled={!n || !p}>Войти</button></form></Sheet>; }
const Meter = ({ t, v }) => <div class="meter"><span>{t}</span>{Array.from({ length: 5 }, (_, i) => <i class={i < v ? 'on' : ''} />)}</div>;
function Player({ id, bot }) {
  const s = useS(), [p, setP] = useState(null), b = bot && s.info.bots.find((x) => x.id === bot);
  const load = () => call('profile', { id }).then(setP, close); useEffect(() => { if (id) load(); }, []);
  if (b) return <Sheet title={b.name}><div class="center"><Ava bot={b.id} s={108} class="pop" /><span class="lvl"><Bot size={13} />Бот</span><p>{b.about}</p></div>{b.style && <div class="meters"><Meter t="Доверчивость" v={b.style[0]} /><Meter t="Напор" v={b.style[1]} /><Meter t="Блеф" v={b.style[2]} /></div>}</Sheet>;
  if (!p) return <Sheet title="Игрок"><div class="center"><span class="skel" /></div></Sheet>;
  return <Sheet title={p.name}><div class="center"><Ava ava={p.ava} s={96} /><span class="lvl"><Star size={12} fill="currentColor" />Уровень {p.level}</span>{p.best && <small class="mut">Лучшее: {p.best.name.toLowerCase()}</small>}</div><div class="trip"><div><Hand size={18} /><b>{fmt(p.hands)}</b><small>раздач</small></div><div><Trophy size={18} /><b>{pct(p.wins, p.hands)}%</b><small>побед</small></div><div><Crown size={18} /><b>{fmt(p.tourWins)}</b><small>турниров</small></div></div>
    {p.friend === 'no' || p.friend === 'in' ? <button type="button" class="btn pri big" onClick={() => run('addFriend', { id }, load)}><UserPlus size={19} />{p.friend === 'in' ? 'Принять' : 'Добавить'}</button> : p.friend === 'sent' ? <p class="center"><Done t="Заявка отправлена" /></p> : p.friend === 'yes' ? <div class="pair"><button type="button" class="btn" onClick={() => run('delFriend', { id }, close)}><UserMinus size={18} />Убрать</button><button type="button" class="btn pri" onClick={() => openDm(p)}><MessageCircle size={18} />Написать</button></div> : null}</Sheet>;
}
function Invite() {
  const s = useS(), code = s.table?.code || s.me.tour?.code, on = s.friends.list, [sent, setSent] = useState([]);
  return <Sheet title="Позвать друзей"><button type="button" class="bigcode" onClick={() => copy(code)}><span>{code}</span><small><Copy size={14} /> Скопировать код</small></button>{on.length > 0 && <div class="list">{on.map((f) => <div class="li"><Ava {...f} on={f.online} /><span class="lt"><b>{f.name}</b><small>{f.where}</small></span>{sent.includes(f.id) ? <Done t="" /> : <button type="button" class="btn get sm" onClick={() => run('invite', { id: f.id }, () => setSent([...sent, f.id]))}>Позвать</button>}</div>)}</div>}{!on.length && <small class="mut center">Друг вводит этот код на главном экране, кнопка «По коду»</small>}</Sheet>;
}
const Help = () => { const s = useS(), v = s.table, sh = v?.mode === 'short' || v?.rule?.id === 'short', list = COMBOS.slice(); if (sh) [list[3], list[4]] = [list[4], list[3]]; return <Sheet title="Комбинации">{v?.rule ? <div class="card-l gift"><RuleTile id={v.rule.id} s={22} /><span class="lt"><b>{v.rule.name}</b><small>{v.rule.text}</small></span></div> : v && v.mode !== 'classic' ? <div class="card-l gift"><Img n={`m-${v.mode}`} s={44} /><span class="lt"><b>{v.modeName}</b><small>{s.info.modes[v.mode].text}</small></span></div> : null}<ol class="list combos">{list.map(([n, c], i) => <li class="li"><span class="pos">{i + 1}</span><span class="lt"><b>{n}</b></span><span class="minis">{c.map((x) => <Card c={x} k="xs" />)}</span></li>)}</ol>{s.layout === 'desk' && <small class="mut keys"><kbd>F</kbd> пас <kbd>C</kbd> чек или колл <kbd>R</kbd> рейз</small>}</Sheet>; };
const Rules = () => { const s = useS(), won = s.me.stats.rules; return <Sheet title="Дурацкий покер"><div class="card-l gift"><Img n="m-silly" s={56} /><span class="lt"><b>Каждая раздача по-новому</b><span class="prog"><Bar v={won} n={13} /><small>{won}/13</small></span></span></div><div class="list rules">{s.info.rules.map((r) => <Li pic={<RuleTile id={r.id} />} title={r.name} sub={r.text} />)}</div></Sheet>; };
const Exit = () => { const t = S.table?.tour; return <Sheet title="Выйти?"><div class="center"><Img n={t ? 'cup' : 'chip'} s={72} /><p>{t ? `Вы займёте ${t.left}-е место и не сможете вернуться.` : 'Поставленные фишки останутся в банке.'}</p></div><div class="pair"><button type="button" class="btn" onClick={() => { close(); run('leave'); }}>Выйти</button><button type="button" class="btn pri" onClick={close}>Остаться</button></div></Sheet>; };

export function Sheets() {
  const s = useS(), sh = s.sheet;
  if (s.tourEnd) { const e = s.tourEnd, done = () => set({ tourEnd: null }); return <Sheet title={e.name} onClose={done}><div class="center place"><Img n={e.place === 1 ? 'crown' : e.prize ? 'cup' : 'm-duel'} s={120} /><strong>{e.place} место</strong><small class="mut">из {e.total}</small>{e.prize ? <span class="won"><Coin s={24} />+{fmt(e.prize)}</span> : <small>Призы были рядом</small>}</div><div class="pair"><button type="button" class="btn" onClick={done}>Закрыть</button>{e.again > 0 && s.me.chips >= e.again && <button type="button" class="btn pri" onClick={() => run('tourQuick', { buy: e.again }, () => { done(); set({ tab: 'tours' }); })}>Ещё раз</button>}</div></Sheet>; }
  if (s.invite) { const i = s.invite, done = () => set({ invite: null }); return <Sheet title="Приглашение" onClose={done}><div class="center"><Img n="m-classic" s={96} /><p><b>{i.from}</b> зовёт играть</p></div><div class="pair"><button type="button" class="btn" onClick={done}>Не сейчас</button><button type="button" class="btn pri" onClick={() => { run('join', { code: i.code }, (r) => { close(); if (r.tour) set({ tab: 'tours' }); }); done(); }}>Войти</button></div></Sheet>; }
  if (!sh) return s.me.fresh ? <Name first key="first" /> : null;
  const W = { earn: Earn, ach: AchCard, item: Item, create: CreateTable, tourCreate: TourCreate, join: Join, name: Name, pass: Pass, login: Login, player: Player, invite: Invite, help: Help, rules: Rules, exit: Exit, dm: Dm, chat: ChatSheet }[sh.k];
  return <W key={sh.k + (sh.id || '')} {...sh} />;
}
const ChatSheet = () => <Sheet title="Чат" tall><ChatBox /></Sheet>;
