import { useEffect, useRef, useState } from 'preact/hooks';
import { Hash, SquarePlus, BookOpen, UserPlus, Check, Timer, Spade, Shuffle, Trophy, Drama, TrendingUp, Medal, Coins, Flame, ShieldCheck, House, Grid2x2, Gem, Dices, Crown, Gift, Star, Copy, Chart, Award, History, Cog, Pencil, Sun, Moon, SunMoon, Volume2, Lightbulb, KeyRound, LogIn, LogOut, Monitor, Smartphone, RotateCwSquare, Lock, User, ArrowUp, X, Bot, Plus, MessageCircle, UserMinus, Hand, Zap, Clover, Apple, Send, Watch, Seal, Infinity, Warn } from './icons.jsx';
import { useS, S, set, run, call, fmt, toast, plural, sync, party, away } from './store.js';
import { affordable, Ava, AVAS, Bar, Card, Chips, Coin, Count, Done, Fan, Li, Num, Ring, Row, RuleTile, Seg, Sheet, PCard, Pic, Plus2, REACT, SuitPick, suitOf, Stakes, Sum, Switch, Tile, open, close, short, useDrag } from './ui.jsx';
import { ChatBox, copy } from './table.jsx';

const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function useClock() { const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 1000); return () => clearInterval(i); }, []); }
const won = (r) => { party(); toast(`+${fmt(r.got)}`, 'coin'); };
const daily = () => run('daily', {}, won), refill = () => run('refill', {}, won);

export const MODE = {
  classic: ['Две карты и пять общих', 'до 6 игроков, 20 секунд на ход'],
  silly: ['Правила меняются каждую раздачу', 'до 6 игроков, 13 правил'],
  omaha: ['Четыре карты, играют две', 'до 6 игроков, 20 секунд на ход'],
  short: ['Без двоек, троек, четвёрок и пятёрок', 'до 6 игроков, 36 карт'],
  blitz: ['Восемь секунд на ход', 'до 6 игроков, 8 секунд на ход'],
  duel: ['Один на один', '2 игрока, 20 секунд на ход'],
};
const QI = { hands: Spade, wins: Trophy, bluff: Drama, silly: Shuffle, combo: TrendingUp, tour: Medal, big: Coins };
const AI = { first: Star, h100: Flame, h1000: ShieldCheck, bluff25: Drama, full: House, quads: Grid2x2, sf: Gem, rules: Dices, twin: Trophy, twin5: Crown, gift: Gift, rich: Coins };

// ---------- Играть ----------
// Каждый режим лежит как карта: нажали и сели за стол
const DECK = ['classic', 'silly', 'omaha', 'short', 'blitz', 'duel'];
export function Play() {
  const s = useS(), me = s.me, { stakes } = s.info, [busy, setBusy] = useState(''), buy = (m) => (x) => (m === 'blitz' ? x.blitz : x.buy);
  const stake = affordable(stakes, s.stake, me.chips, buy());
  const go = (mode) => { setBusy(mode); set({ mode }); call('quick', { mode, stake }).catch(() => {}).finally(() => setBusy('')); };
  return <div class="page play">
    <section class="start"><Stakes value={s.stake} onChange={(v) => set({ stake: v })} list={stakes} chips={me.chips} buy={buy()} /></section>
    <section class="deck" aria-label="Режимы">{DECK.map((id) => { const sum = buy(id)(stakes[stake]); return <button type="button" key={id} data-m={id} class={`mode ${busy === id ? 'going' : ''}`} disabled={!!busy || me.chips < sum} onClick={() => go(id)} aria-label={`Играть: ${s.info.modes[id].name}, вход ${fmt(sum)}`}><Pic id={id} /><b class="nm">{s.info.modes[id].name.replace('Короткая колода', 'Короткая').replace(' покер', '')}</b><small>{MODE[id][0]}</small></button>; })}</section>
    <div class="aside">
      {me.refill.ok && <section class="card-l gift"><Tile i={Coins} s={24} /><span class="lt"><b>Фишки кончились</b><small>2 000 каждый час</small></span><button type="button" class="btn pri sm" disabled={me.refill.inMs > 0} onClick={refill}>{me.refill.inMs > 0 ? `${Math.ceil(me.refill.inMs / 60000)} мин` : 'Взять'}</button></section>}
      {me.daily.ready && <section class="card-l gift"><Tile i={Gift} s={24} /><span class="lt"><b>Бонус дня</b><Days /></span><button type="button" class="btn pri sm" onClick={daily}>+{fmt(me.daily.list[me.daily.streak % 7])}</button></section>}
      <Quests />
    </div>
  </div>;
}
const Days = () => { const d = S.me.daily, k = d.streak % 7; return <span class="days" aria-label={`День ${k + 1} из 7`}>{d.list.map((_, i) => <i class={i < k ? 'was' : i === k && d.ready ? 'now' : ''} />)}</span>; };
const Quests = () => <section class="grp"><h2>Задания</h2><div class="list">{S.me.quests.map((q) => { const I = QI[q.id] || Star, ok = q.n >= q.need; return <div class="li quest"><Tile i={I} /><span class="lt"><b>{q.text}</b><span class="prog"><Bar v={q.n} n={q.need} /><small>{q.n}/{q.need}</small></span></span>{q.got ? <Done t="" /> : ok ? <button type="button" class="btn pri sm" onClick={() => run('quest', { id: q.id }, won)}>+{fmt(q.prize)}</button> : <Sum v={q.prize} />}</div>; })}</div></section>;

// ---------- Магазин ----------
// Сколько раз с этим набором можно сесть за стол: понятнее, чем голая сумма
const enough = (n) => { const L = S.info.stakes.filter((x) => n >= x.buy * 4), x = L.at(-1), k = Math.floor(n / x.buy); return `${k} ${plural(k, 'вход', 'входа', 'входов')} за стол ${fmt(x.sb)}/${fmt(x.bb)}`; };
const till = (t) => new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
const PlusCard = () => { const me = useS().me, P = S.info.plus; return <button type="button" class="plusc" onClick={() => open('plus')}><span><b>BLEFF <Plus2 /></b><small>{me.plus ? `Включён до ${till(me.plus)}` : 'Свои турниры без ограничений, бонус вдвое'}</small></span><em>{me.plus ? 'Открыть' : me.trialUsed ? `${P.rub} ₽ в месяц` : `${P.trial} дней бесплатно`}</em></button>; };
function PlusSheet() {
  const s = useS(), me = s.me, P = s.info.plus, F = s.info.tourFree;
  const perks = [[Trophy, 'Свои турниры без ограничений', `До 18 игроков. Без подписки ${F.perDay} в день и до ${F.size} игроков`], [Gift, 'Ежедневный бонус вдвое больше', `До ${fmt(14000)} фишек на седьмой день`], [Send, `Подарки друзьям до ${fmt(P.gift)} в день`, 'Без подписки до 20 000'], [Seal, 'Две особые рубашки и значок у имени', '«Золотая» и BLEFF']];
  return <Sheet title="BLEFF Plus" cta={me.plus ? <button type="button" class="btn big" onClick={close}>Включён до {till(me.plus)}</button> : !me.trialUsed ? <button type="button" class="btn pri big" onClick={() => run('trial', {}, () => { party(); toast('BLEFF Plus включён', 'good'); close(); })}>Попробовать {P.trial} дней бесплатно</button> : s.info.pay ? <button type="button" class="btn pri big" onClick={() => away('pay', { id: 'plus' })}>Оформить за {P.rub} ₽</button> : <NoPay />}>
    <div class="center plusb"><strong>{P.rub} ₽</strong><small class="mut">за {P.days} дней, без автопродления</small></div>
    <div class="list">{perks.map(([I, t, x]) => <Li key={t} icon={I} title={t} sub={x} />)}</div><small class="mut note">На карты и шансы подписка не влияет: за столом все равны.</small></Sheet>;
}
const NoPay = () => <p class="nopay"><Warn size={20} /><span><b>Оплата ещё не подключена</b>Купить пока нельзя, деньги не спишутся</span></p>;
export function Shop() {
  const s = useS(), me = s.me, d = me.daily, k = d.streak % 7;
  return <div class="page shop">
    <PlusCard />
    <section class="grp"><h2>Наборы фишек</h2><div class="list packs2">{s.info.packs.map((p, i) => <button type="button" class="li" key={p.id} onClick={() => open('pack', { id: p.id })}><Chips n={i + 1} w={30} /><span class="lt"><b>{fmt(p.chips)} фишек</b><small>{enough(p.chips)}</small></span><span class="price">{fmt(p.rub)} ₽</span></button>)}</div></section>
    <section class="grp"><h2>Бонус каждый день</h2><div class="card-l free"><div class="week">{d.list.map((p, i) => <span key={i} class={i < k ? 'was' : i === k ? (d.ready ? 'now' : 'next') : ''}><i>{i < k ? <Check size={15} /> : i === 6 ? <Gift size={16} /> : i + 1}</i><b>{short(p)}</b></span>)}</div>
      {d.ready ? <button type="button" class="btn pri" onClick={daily}>Забрать {fmt(d.list[k])}</button> : <p class="mut">Следующий бонус завтра: <b>{fmt(d.list[k])}</b></p>}</div>
      {me.refill.ok && <div class="list"><Li icon={Coins} title="Помощь новичку" sub="2 000 раз в час" end={<button type="button" class="btn pri sm" disabled={me.refill.inMs > 0} onClick={refill}>{me.refill.inMs > 0 ? `${Math.ceil(me.refill.inMs / 60000)} мин` : 'Взять'}</button>} /></div>}</section>
    {[['back', 'Рубашка карт'], ['face', 'Лицо карт']].map(([k, t]) => <section class="grp"><h2>{t}</h2><div class="goods">{Object.entries(s.info.shop).filter(([id]) => id.startsWith(k)).map(([id, it]) => { const own = me.items.includes(id), on = me[k] === id.split(':')[1]; return <button type="button" class={on ? 'on' : ''} aria-pressed={on} onClick={() => (own || (it.plus && me.plus) ? run('buy', { id }) : it.plus ? open('plus') : open('item', { id }))}>{good(id)}<b>{it.name}</b>{on ? <Done t="" /> : own ? <small>Ваша</small> : it.plus ? <Plus2 /> : <span class="sum"><Coin s={14} />{fmt(it.price)}</span>}</button>; })}</div></section>)}
  </div>;
}
function Pack({ id }) {
  const s = useS(), i = s.info.packs.findIndex((p) => p.id === id), p = s.info.packs[i];
  return <Sheet title="Покупка фишек" cta={s.info.pay ? <button type="button" class="btn pri big" onClick={() => away('pay', { id })}>Оплатить {fmt(p.rub)} ₽</button> : <NoPay />}>
    <div class="center packbig"><Chips n={i + 1} w={64} /><strong>{fmt(p.chips)}</strong><small class="mut">фишек, {enough(p.chips)}</small></div>
    <div class="list bill"><Li title="Цена" end={<b>{fmt(p.rub)} ₽</b>} /><Li title="Сейчас на счёте" end={fmt(s.me.chips)} /><Li title="Станет" end={<b>{fmt(s.me.chips + p.chips)}</b>} /><Li title="Способ оплаты" end="Карта или СБП" /></div>
    <small class="mut note">Фишки нужны только для игры. Обменять их обратно на деньги нельзя.</small></Sheet>;
}

// ---------- Турниры ----------
const Prizes = ({ list }) => <span class="prizes">{list.map((p, i) => <i><small>{i + 1} место</small>{fmt(p)}</i>)}</span>;
export function Tours() {
  const s = useS(), T = s.tours, my = s.me.tour, f = T.free; useClock();
  const ms = (c) => c.startIn - (performance.now() - S.toursAt);
  const act = (c, k = 'sm') => (c.in ? <button type="button" class={`btn ${k}`} onClick={() => run('tourLeave')}>Отменить</button> : <button type="button" class={`btn ${k === 'big' ? 'pri big' : 'sm'}`} disabled={!!my || s.me.chips < c.buy} onClick={() => run('tourJoin', { id: c.id })}>{c.buy ? `За ${fmt(c.buy)}` : 'Записаться'}</button>);
  return <div class="page tours">
    <section class="hero" data-m={f.mode || 'silly'}><Fan cards={[49, 45, 41]} /><small>Бесплатный турнир</small><h2>{fmt(f.fund)}</h2><small>{f.modeName}, записались {f.count} из {f.size}</small><Prizes list={f.prizes} /><div class="when"><span class="count"><small>Старт через</small>{clock(ms(f))}</span>{act(f, 'big')}</div></section>
    <div class="cols"><section class="grp"><h2>Быстрые</h2><div class="list plain">{T.quick.map((c) => <div class="li"><span class="lt"><b>Призы {fmt(c.prizes[0])} и {fmt(c.prizes[1])}</b><small>{c.in ? <span class="go">{c.startIn ? `Старт через ${clock(ms(c))}` : 'Ждём начала'}</span> : '6 игроков, старт сразу'}</small></span>{act(c)}</div>)}</div></section>
      <section class="grp"><h2>С друзьями</h2>{T.own.length > 0 && <div class="list own">{T.own.map((c) => <div class="own1"><div class="li"><Fan id={c.mode} k="xs" /><span class="lt"><b>{c.name}</b><small>{c.modeName}, {c.count} из {c.size}</small></span>{act(c)}</div>{c.in && <div class="pair"><button type="button" class="btn sm" onClick={() => copy(c.code)}><Copy size={15} />{c.code}</button><button type="button" class="btn sm" onClick={() => open('invite')}><UserPlus size={15} />Позвать</button>{c.host && <button type="button" class="btn pri sm" onClick={() => run('tourStart')}>Начать</button>}</div>}</div>)}</div>}
        <div class="list">{!my && <Li icon={SquarePlus} title="Создать турнир" onClick={() => open('tourCreate')} />}<Li icon={Hash} title="Войти по коду" onClick={() => open('join')} /></div></section></div>
  </div>;
}

// ---------- Друзья ----------
export function Friends() {
  const s = useS(), F = s.friends, [name, setName] = useState(''), [top, setTop] = useState(null), [scope, setScope] = useState('friends');
  useEffect(() => { call('top', { scope }, true).then(setTop, () => {}); }, [scope, F.list.length]);
  const add = (e) => { e.preventDefault(); if (name.trim()) run('addFriend', { name }, (r) => { toast(`Заявка отправлена: ${r.name}`, 'good'); setName(''); }); };
  const none = !F.list.length && !F.incoming.length && !F.outgoing.length, rest = top || [];
  return <div class="page friends"><div class="cols"><div>
    <form class="field-ic" onSubmit={add}><UserPlus size={17} /><input aria-label="Имя игрока" placeholder="Добавить по имени" maxLength={14} value={name} onInput={(e) => setName(e.target.value)} />{name.trim() && <button class="ic pri" type="submit" aria-label="Отправить заявку"><Plus size={17} strokeWidth={2.8} /></button>}</form>
    {F.incoming.length > 0 && <div class="list">{F.incoming.map((f) => <div class="li"><Ava {...f} /><span class="lt"><b>{f.name}</b><small>хочет в друзья</small></span><button type="button" class="ic" aria-label={`Отклонить: ${f.name}`} onClick={() => run('delFriend', { id: f.id })}><X size={17} strokeWidth={2.6} /></button><button type="button" class="ic pri" aria-label={`Принять: ${f.name}`} onClick={() => run('addFriend', { id: f.id })}><Check size={17} strokeWidth={2.8} /></button></div>)}</div>}
    {(F.list.length > 0 || F.outgoing.length > 0) && <div class="list">{F.list.map((f) => <div class="li two"><button type="button" class="fmain" onClick={() => open('player', { id: f.id })}><Ava {...f} on={f.online} /><span class="lt"><b>{f.name}{f.plus && <Plus2 />}</b><small>{f.where}</small></span>{f.unread > 0 && <span class="badge">{f.unread}</span>}</button>{f.canJoin && !s.table ? <button type="button" class="btn get sm" onClick={() => run('joinFriend', { id: f.id })}>Подсесть</button> : <button type="button" class="ic" aria-label={`Написать: ${f.name}`} onClick={() => openDm(f)}><MessageCircle size={18} /></button>}<button type="button" class="ic" aria-label={`Передать фишки: ${f.name}`} onClick={() => openDm(f, true)}><Send size={18} /></button></div>)}
      {F.outgoing.map((f) => <div class="li dimmed"><Ava {...f} /><span class="lt"><b>{f.name}</b><small>ещё не ответил</small></span><button type="button" class="ic" aria-label={`Отозвать заявку: ${f.name}`} onClick={() => run('delFriend', { id: f.id })}><X size={17} strokeWidth={2.6} /></button></div>)}</div>}
    {none && <div class="none"><span class="trio"><Ava ava={(s.me.ava + 4) % AVAS} s={52} /><Ava ava={s.me.ava} s={68} /><Ava ava={(s.me.ava + 7) % AVAS} s={52} /></span><b>Играйте со своими</b><small>Пусть друг добавит вас по имени</small><button type="button" class="btn sm" onClick={() => copy(s.me.name, 'Имя')}><Copy size={15} />{s.me.name}</button></div>}
  </div><section class="grp top"><h2>Неделя</h2><Seg label="Рейтинг" value={scope} onChange={setScope} options={[['friends', 'Друзья'], ['all', 'Все']]} />
    {rest.length > 0 && <div class="list">{rest.map((p, i) => <button type="button" class={`li ${p.me ? 'me' : ''}`} onClick={() => open('player', { id: p.id })}><span class="pos">{i + 1}</span><Ava {...p} s={36} /><span class="lt"><b>{p.name}</b></span><Num v={p.n} sign class="end" /></button>)}</div>}
    {top && !top.length && <div class="none"><small>На этой неделе ещё никто не играл</small></div>}
  </section></div></div>;
}
export const openDm = (f, gift) => { set({ dm: { id: f.id, name: f.name, ava: f.ava, on: f.online, gift, list: [] }, sheet: { k: 'dm' } }); call('dms', { id: f.id }, true).then((list) => S.dm?.id === f.id && set({ dm: { ...S.dm, list } }), () => {}); };
function Dm() {
  const s = useS(), d = s.dm, [text, setText] = useState(''), [gift, setGift] = useState(!!d?.gift), [sum, setSum] = useState(1000);
  if (!d) return null;
  const send = (e) => { e.preventDefault(); if (text.trim()) run('dm', { id: d.id, text }, () => setText('')); };
  const max = Math.min(s.me.chips, s.me.giftLeft), can = s.table?.code || s.me.tour?.code;
  const foot = gift ? <div class="giftbox"><Seg label="Сколько передать" value={sum} onChange={setSum} options={[500, 1000, 5000, 10000].map((n) => [n, fmt(n), n > max])} /><small class="mut">Сегодня можно передать ещё {fmt(max)}</small><div class="pair"><button type="button" class="btn" onClick={() => setGift(false)}>Назад</button><button type="button" class="btn pri" disabled={sum > max} onClick={() => run('gift', { id: d.id, amount: sum }, () => { setGift(false); party(); })}>Передать {fmt(sum)}</button></div></div>
    : <form class="compose" onSubmit={send}><button type="button" class="ic" aria-label="Передать фишки" onClick={() => setGift(true)}><Send size={19} /></button>{can && <button type="button" class="ic" aria-label="Позвать к себе" onClick={() => run('invite', { id: d.id })}><UserPlus size={18} /></button>}<input aria-label="Сообщение" placeholder="Сообщение" maxLength={300} value={text} onInput={(e) => setText(e.target.value)} /><button class="ic pri" type="submit" aria-label="Отправить" disabled={!text.trim()}><ArrowUp size={18} strokeWidth={2.8} /></button></form>;
  return <Sheet title={d.name} tall cta={foot} left={<button type="button" class="avbtn" aria-label="Профиль" onClick={() => open('player', { id: d.id })}><Ava ava={d.ava} s={32} on={d.on} /></button>}>
    <div class="msgs dm">{d.list.length ? d.list.slice().reverse().map((m) => <p key={m.id} class={`${m.a === s.me.id ? 'my' : ''} ${m.chips ? 'gift' : ''}`}>{m.chips ? <><small>{m.a === s.me.id ? 'Вы передали' : 'Вам передали'}</small><Num v={m.chips} /></> : m.text}{m.code && m.a !== s.me.id && <button type="button" class="btn sm" onClick={() => run('join', { code: m.code }, () => close())}>Войти · {m.code}</button>}</p>) : <div class="none"><Ava ava={d.ava} s={64} /><small>Напишите первым</small></div>}</div>
  </Sheet>;
}

// ---------- Кабинет ----------
export const SUBS = { stats: 'Статистика', ach: 'Награды', hist: 'История', set: 'Настройки' };
const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
export function Cabinet() {
  const s = useS(), me = s.me, st = me.stats, desk = s.layout === 'desk', sub = s.sub || (desk ? 'stats' : null), n = me.ach.filter((a) => a.n >= a.need && !a.got).length;
  const go = (k) => () => set({ sub: k, dir: 'in' });
  const [h, setH] = useState(null); useEffect(() => { call('history', {}, true).then(setH, () => {}); }, [me.chips]);
  const root = <div class="cabroot">
    <section class="idc"><button type="button" class="pic" aria-label="Сменить лицо" onClick={() => open('name')}><Ring v={me.xp / me.xpNeed} s={84}><Ava ava={me.ava} s={66} /></Ring></button><div><h2>{me.name}{me.plus > 0 && <Plus2 />}</h2><small>Уровень {me.level}, {me.xp} из {me.xpNeed}</small></div><button type="button" class="btn sm" data-glass="button" onClick={() => open('name')}>Изменить</button></section>
    <nav class="acts4" aria-label="Кабинет">{[['stats', Chart, 'Статистика'], ['ach', Award, 'Награды'], ['hist', History, 'История'], ['set', Cog, 'Настройки']].map(([k, I, t]) => <button type="button" key={k} aria-current={desk && sub === k ? 'page' : undefined} onClick={go(k)}><span class="rnd" data-glass="panel"><I size={24} /></span>{t}{k === 'ach' && n > 0 && <i class="badge">{n}</i>}</button>)}</nav>
    <section class="card-l perf"><header><small>Итог за всё время</small><strong>{st.net > 0 && '+'}<Count v={st.net} /></strong></header>{h?.length > 0 ? <Bars list={h.slice(0, 24)} /> : <p class="mut">Здесь появятся ваши раздачи</p>}</section>
    <div class="six">{[[Watch, spent(st.sec), 'в игре'], [Spade, fmt(st.hands), plural(st.hands, 'раздача', 'раздачи', 'раздач')], [Trophy, `${pct(st.wins, st.hands)}%`, 'побед'], [Coins, short(st.avgPot), 'средний банк'], [Crown, short(st.bigpot), 'лучший банк'], [Flame, st.runMax, 'побед подряд']].map(([I, v, t]) => <div key={t}><I size={19} /><b>{v}</b><small>{t}</small></div>)}</div>
    <PlusCard />
  </div>;
  const P = sub && { stats: Stats, ach: Achs, hist: Hist, set: Settings }[sub];
  if (desk) return <div class="page cabdesk">{root}<section class="cabsub" key={sub}><h2 class="big">{SUBS[sub]}</h2><P /></section></div>;
  return <div class={`page cab ${sub ? 'push' : s.dir === 'out' ? 'pop' : ''}`} key={sub || 'root'}>{sub ? <P /> : root}</div>;
}
const spent = (n) => (n < 60 ? `${n || 0} с` : n < 3600 ? `${Math.floor(n / 60)} мин` : `${(n / 3600).toFixed(n < 36000 ? 1 : 0).replace('.', ',')} ч`);
// Каждый столбик это раздача: вверх выигрыш, вниз проигрыш. Нажали и увидели сумму
function Bars({ list }) {
  const l = list.slice().reverse(), [on, setOn] = useState(-1), top = Math.max(1, ...l.map((x) => Math.abs(x.delta))), x = l[on];
  return <div class="bars"><div role="img" aria-label={`Последние раздачи: ${l.length}`}>{l.map((b, i) => <button type="button" key={b.ts} tabIndex={-1} class={`${b.delta > 0 ? 'up' : 'dn'} ${on === i ? 'on' : ''}`} onClick={() => setOn(on === i ? -1 : i)} onMouseEnter={() => setOn(i)}><i style={{ '--h': `${8 + Math.sqrt(Math.abs(b.delta) / top) * 92}%`, '--i': i }} /></button>)}</div><small>{x ? <>{x.title}: <b class={x.delta > 0 ? 'plus' : ''}>{x.delta > 0 && '+'}{fmt(x.delta)}</b></> : `Последние ${l.length} ${plural(l.length, 'раздача', 'раздачи', 'раздач')}`}</small></div>;
}
function Stats() {
  const st = S.me.stats, [h, setH] = useState(null); useEffect(() => { call('history', {}, true).then(setH, () => {}); }, [S.me.chips]);
  if (!st.hands) return <div class="none"><Fan id="classic" /><b>Здесь появится ваша игра</b><small>График, победы и лучшая комбинация</small><button type="button" class="btn pri sm" onClick={() => set({ tab: 'play', sub: null })}>Играть</button></div>;
  const seg = [['g', 'Забрали без вскрытия', st.bluff], ['b', 'Выиграли на вскрытии', st.showWins], ['r', 'Проиграли на вскрытии', Math.max(0, st.shows - st.showWins)]]; seg.push(['n', 'Сбросили карты', Math.max(0, st.hands - seg.reduce((a, x) => a + x[2], 0))]);
  const sum = h?.reduce((a, x) => a + x.delta, 0);
  return <div class="stack-v stats">
    <section class="card-l net"><small>Итог за всё время</small><strong class={st.net < 0 ? 'neg' : ''}>{st.net > 0 && '+'}<Count v={st.net} /></strong>{h?.length > 1 && <><Bars list={h} /><small>Последние {h.length}: {sum > 0 && '+'}{fmt(sum)}</small></>}</section>
    <section class="card-l outs"><header><b>{pct(st.wins, st.hands)}% побед</b><small>{fmt(st.hands)} {plural(st.hands, 'раздача', 'раздачи', 'раздач')}</small></header><div class="segs">{seg.map(([c, , n]) => n > 0 && <i data-c={c} style={{ flexGrow: n }} />)}</div><ul>{seg.map(([c, t, n]) => <li><i data-c={c} />{t}<b>{fmt(n)}</b></li>)}</ul></section>
    <div class="facts">{[[Coins, 'Крупнейший банк', st.bigpot], [Trophy, 'Турниров', st.tours], [Crown, 'Первых мест', st.tourWins, 'p'], [Dices, 'Правил покорено', `${st.rules}/13`, 'b']].map(([I, t, v, c = I.c]) => <div data-c={c}><i class="tile" data-c={c}><I size={22} /></i><b>{typeof v === 'number' ? fmt(v) : v}</b><small>{t}</small></div>)}</div>
    {st.best && <section class="card-l bestc"><small>Лучшая комбинация</small><b>{st.best.name}</b><div class="hand">{st.best.cards.map((c, i) => <Card c={c} k="md" i={i} />)}</div></section>}
  </div>;
}
const Achs = () => <div class="badges">{S.me.ach.map((a) => { const I = AI[a.id] || Star, ok = a.n >= a.need; return <button type="button" class={a.got ? 'got' : ok ? 'ok' : 'no'} onClick={() => open('ach', { id: a.id })}><Ring v={a.n / a.need} s={62}><Tile i={I} s={24} /></Ring><b>{a.name}</b>{ok && !a.got && <i class="dot" />}</button>; })}</div>;
function AchCard({ id }) {
  const s = useS(), a = s.me.ach.find((x) => x.id === id), I = AI[id] || Star, ok = a.n >= a.need;
  return <Sheet title={a.name}><div class="center"><Ring v={a.n / a.need} s={112}><Tile i={I} s={44} /></Ring><p>{a.text}</p>{a.need > 1 && <small class="mut">{fmt(a.n)} из {fmt(a.need)}</small>}</div>{a.got ? <p class="center"><Done /></p> : <button type="button" class="btn pri big" disabled={!ok} onClick={() => run('achieve', { id }, (r) => { won(r); close(); })}>{ok ? 'Забрать' : 'Приз'} {fmt(a.prize)}</button>}</Sheet>;
}
const good = (id, big) => { const [k, v] = id.split(':'); return k === 'back' ? <Card c={-1} back={v} k={big ? 'xl' : 'md'} /> : <span class={`f-${v}`}><Card c={41} k={big ? 'xl' : 'md'} /></span>; };
function Item({ id }) { const s = useS(), it = s.info.shop[id], no = s.me.chips < it.price; return <Sheet title={it.name}><div class="center show">{good(id, true)}</div><button type="button" class="btn pri big" disabled={no} onClick={() => run('buy', { id }, () => { close(); party(); })}>{no ? `Нужно ${fmt(it.price)} фишек` : `Купить за ${fmt(it.price)}`}</button></Sheet>; }
const HRow = ({ x }) => <div class="li"><span class="minis">{x.cards.slice(0, 4).map((c) => <Card c={c} k="xs" />)}</span><span class="lt"><b>{x.title}</b><small>{x.note}</small></span><Num v={x.delta} sign class={`end ${x.delta > 0 ? 'plus' : ''}`} /></div>;
function Hist() {
  const s = useS(), [h, setH] = useState(null);
  useEffect(() => { call('history', {}, true).then(setH, () => {}); }, [s.me.chips]);
  const dayOf = (t) => { const d = new Date(t).toDateString(), n = Date.now(); return d === new Date(n).toDateString() ? 'Сегодня' : d === new Date(n - 864e5).toDateString() ? 'Вчера' : new Date(t).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' }); };
  const g = []; h?.forEach((x) => { const d = dayOf(x.ts); if (g.at(-1)?.[0] !== d) g.push([d, []]); g.at(-1)[1].push(x); });
  if (h && !h.length) return <div class="none"><Fan id="classic" /><b>Пока пусто</b><small>Сыграйте первую раздачу</small><button type="button" class="btn pri sm" onClick={() => set({ tab: 'play', sub: null })}>Играть</button></div>;
  return <div class="stack-v">{g.map(([d, l]) => <section class="grp"><h2>{d}</h2><div class="list hist">{l.map((x) => <HRow x={x} />)}</div></section>)}</div>;
}
const Goo = ({ size = 20 }) => <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" /><path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" /><path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" /><path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" /></svg>;
const Yan = ({ size = 20 }) => <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="12" fill="#FC3F1D" /><path fill="#fff" d="M13.6 18.7h2.2V5.3h-3.2c-3.2 0-4.9 1.65-4.9 4.07 0 1.94.92 3.08 2.57 4.26l-2.86 5.07h2.4l3.19-5.7-1.1-.74c-1.34-.9-2-1.61-2-3.13 0-1.34.95-2.25 2.74-2.25h.96z" /></svg>;
const SVC = [['google', 'Google', Goo], ['apple', 'Apple', Apple], ['yandex', 'Яндекс', Yan]];
const Social = () => { const a = useS().info.auth, any = SVC.some(([k]) => a[k]); return <div class="social"><div>{SVC.map(([k, t, I]) => <button type="button" class="btn" data-glass="button" disabled={!a[k]} aria-label={`Войти через ${t}`} onClick={() => away('social', { p: k })}><I size={20} />{t}</button>)}</div>{!any && <small class="mut">Вход через сервисы скоро заработает</small>}</div>; };
function Settings() {
  const s = useS(), p = s.me.prefs, up = (d) => run('prefs', d);
  return <div class="stack-v sets">
    <section class="grp"><h2>Вид</h2><Seg label="Тема" value={p.theme || 'auto'} onChange={(v) => up({ theme: v })} options={[['light', <><Sun size={16} />Светлая</>], ['dark', <><Moon size={16} />Тёмная</>], ['auto', <><SunMoon size={16} />Авто</>]]} />
      {s.big ? <Seg label="Экран" value={s.view} onChange={(v) => set({ view: v })} options={[['auto', <><Monitor size={16} />Компьютер</>], ['port', <><Smartphone size={16} />Телефон</>], ['land', <><Smartphone size={16} class="side90" />Боком</>]]} /> : <Seg label="Экран" value={s.rot} onChange={(v) => set({ rot: v })} options={[[false, <><Smartphone size={16} />Как держу</>], [true, <><RotateCwSquare size={16} />Повернуть</>]]} />}</section>
    <section class="grp"><h2>Игра</h2><div class="list"><Switch icon={Volume2} label="Звук" value={p.sound !== false} onChange={(v) => up({ sound: v })} /><Switch icon={Clover} label="Четыре цвета мастей" value={p.four} onChange={(v) => up({ four: v })} /><Switch icon={Lightbulb} label="Подсказывать комбинацию" value={p.hint !== false} onChange={(v) => up({ hint: v })} /></div></section>
    <section class="grp"><h2>Быстрый вход</h2><div class="list">{SVC.map(([k, t, I]) => { const on = s.me.links.includes(k), can = s.info.auth[k]; return <Li pic={<span class="tile"><I size={21} /></span>} title={t} end={on ? <Done t="Привязан" /> : can ? <button type="button" class="btn sm" onClick={() => away('social', { p: k })}>Привязать</button> : 'Скоро'} />; })}</div></section>
    <section class="grp"><h2>Аккаунт</h2><div class="list"><Li icon={User} title="Имя и аватар" onClick={() => open('name')} /><Li icon={KeyRound} title="Пароль" end={s.me.hasPass ? 'Задан' : 'Не задан'} onClick={() => open('pass')} /><Li icon={LogIn} title="Войти в другой" onClick={() => open('login')} />{(s.me.hasPass || s.me.links.length > 0) && <Li icon={LogOut} title="Выйти" danger onClick={() => run('logout', {}, sync)} />}</div><small class="mut note">{s.me.hasPass ? 'Вход с любого устройства по имени и паролю. ' : 'С паролем можно войти с другого устройства. '}Фишки игровые, на деньги не меняются.</small></section>
  </div>;
}

// ---------- Окна ----------
const COMBOS = [['Роял-флеш', [48, 44, 40, 36, 32]], ['Стрит-флеш', [29, 25, 21, 17, 13]], ['Каре', [40, 41, 42, 43, 9]], ['Фулл-хаус', [44, 45, 46, 20, 21]], ['Флеш', [49, 37, 29, 17, 5]], ['Стрит', [36, 33, 30, 27, 20]], ['Тройка', [28, 29, 30, 47, 8]], ['Две пары', [48, 49, 24, 26, 15]], ['Пара', [40, 42, 33, 19, 4]], ['Старшая карта', [48, 37, 30, 15, 4]]];
const ModePick = ({ value, onChange, skip }) => { const ref = useRef(); useDrag(ref); return <div class="mpick" role="radiogroup" aria-label="Режим" ref={ref}>{Object.entries(S.info.modes).filter(([k]) => k !== skip).map(([k, m]) => <button type="button" role="radio" aria-checked={value === k} onClick={() => onChange(k)}><span><Fan id={k} k="xs" /></span>{m.name.replace('Короткая колода', 'Короткая')}</button>)}</div>; };
function CreateTable() {
  const s = useS(), [d, setD] = useState({ mode: s.mode || 'silly', stake: affordable(s.info.stakes, s.stake, s.me.chips, (x) => x.buy), bots: 3, level: 'normal' }), up = (k) => (v) => setD({ ...d, [k]: v }), st = s.info.stakes[d.stake], max = d.mode === 'duel' ? 1 : 5;
  const buy = (x) => (d.mode === 'blitz' ? x.blitz : x.buy), bots = Math.min(d.bots, max);
  return <Sheet title="Свой стол" cta={<button type="button" class="btn pri big" disabled={s.me.chips < buy(st)} onClick={() => run('create', { ...d, bots }, (r) => { close(); toast(`Код стола: ${r.code}`); })}>Открыть за {fmt(buy(st))}</button>}>
    <ModePick value={d.mode} onChange={up('mode')} /><Stakes value={d.stake} onChange={up('stake')} list={s.info.stakes} chips={s.me.chips} buy={buy} />
    <Row label={bots ? `Боты: ${bots}` : 'Без ботов, только друзья'}><div class="slots" role="group" aria-label="Число ботов">{Array.from({ length: max }, (_, i) => <button type="button" class={i < bots ? 'on' : ''} aria-label={`Ботов: ${i + 1}`} aria-pressed={i < bots} onClick={() => up('bots')(bots === i + 1 ? i : i + 1)}>{i < bots ? <Bot size={21} /> : <Plus size={19} />}</button>)}</div></Row>
    {bots > 0 && <Seg label="Сила ботов" value={d.level} onChange={up('level')} options={[['easy', 'Слабые'], ['normal', 'Средние'], ['hard', 'Сильные']]} />}</Sheet>;
}
function TourCreate() {
  const s = useS(), free = !s.me.plus, left = s.me.toursLeft, F = s.info.tourFree, [d, setD] = useState({ name: '', mode: 'silly', buy: 500, size: 6, speed: 'fast', bots: true }), up = (k) => (v) => setD({ ...d, [k]: v });
  return <Sheet title="Новый турнир" cta={free && !left && !s.me.tour ? <button type="button" class="btn pri big" onClick={() => open('plus')}>Снять ограничение с Plus</button> : <button type="button" class="btn pri big" disabled={!!s.me.tour} onClick={() => run('tourCreate', d, (r) => { close(); set({ tab: 'tours' }); toast(`Код турнира: ${r.code}`); })}>{s.me.tour ? 'Вы уже в турнире' : 'Создать'}{!s.me.tour && d.buy > 0 && ` за ${fmt(d.buy)}`}</button>}>
    {free && <button type="button" class="limit" onClick={() => open('plus')}><Trophy size={19} /><span><b>{left ? `Сегодня можно создать ещё ${left}` : 'На сегодня турниры закончились'}</b>Без подписки {F.perDay} в день, до {F.size} игроков</span><Plus2 /></button>}<ModePick value={d.mode} onChange={up('mode')} skip="duel" />
    <label class="field-ic"><Pencil size={16} /><input aria-label="Название" maxLength={24} placeholder={`Турнир ${s.me.name}`} value={d.name} onInput={(e) => up('name')(e.target.value)} /></label>
    <Row label="Игроков"><Seg label="Игроков" value={d.size} onChange={up('size')} options={[2, 4, 6, 12, 18].map((n) => [n, free && n > F.size ? <><Lock size={13} />{n}</> : n, free && n > F.size])} /></Row>
    <Row label="Взнос"><Seg label="Взнос" value={d.buy} onChange={up('buy')} options={[0, 500, 1000, 5000, 10000].map((n) => [n, n ? short(n) : 'Нет', n > s.me.chips])} /></Row>
    <Row label="Блайнды растут каждые"><Seg label="Рост блайндов" value={d.speed} onChange={up('speed')} options={[['fast', <><Zap size={15} />1,5 мин</>], ['normal', <><Timer size={15} />3,5 мин</>]]} /></Row>
    <div class="list"><Switch icon={Bot} label="Добрать ботами" value={d.bots} onChange={up('bots')} /></div></Sheet>;
}
function Join() {
  const [c, setC] = useState(''), go = (code) => run('join', { code }, (r) => { close(); if (r.tour) set({ tab: 'tours' }); });
  const inp = (e) => { const v = e.target.value.replace(/\D/g, '').slice(0, 5); e.target.value = v; setC(v); if (v.length === 5) go(v); };
  return <Sheet title="Войти по коду"><form class="center" onSubmit={(e) => { e.preventDefault(); if (c.length === 5) go(c); }}><label class="code5"><input aria-label="Код из 5 цифр" inputMode="numeric" autocomplete="off" maxLength={5} value={c} onInput={inp} />{Array.from({ length: 5 }, (_, i) => <span class={i === c.length ? 'cur' : ''}>{c[i]}</span>)}</label><small class="mut">Код стола или турнира от друга</small></form></Sheet>;
}
// Первый вход: собираем свою игральную карту
export function Welcome() {
  const s = useS(), [n, setN] = useState(''), [ava, setAva] = useState(s.me.ava), [suit, setSuit] = useState(0), ok = n.trim().length > 1;
  return <main class="hi"><form id="who" onSubmit={(e) => { e.preventDefault(); run('prefs', { ava, suit: `s${suit}` }); run('name', { name: n }); }}>
    <h1>Ваша карта</h1>
    <PCard ava={ava} name={n} suit={suit} s={132} onFace={() => setAva((ava + 1) % AVAS)}><input aria-label="Имя в игре" maxLength={14} autocomplete="nickname" value={n} placeholder="Ваше имя" onInput={(e) => setN(e.target.value)} /><small>Нажмите на лицо, чтобы сменить</small></PCard>
    <SuitPick value={suit} onChange={setSuit} />
    <button class="btn pri big" type="submit" data-glass="button" disabled={!ok}>Сесть за стол</button>
    <Social />
    <button type="button" class="btn quiet" onClick={() => open('login')}>У меня есть аккаунт</button>
  </form></main>;
}
function Name() {
  const s = useS(), [n, setN] = useState(s.me.name), [ava, setAva] = useState(s.me.ava), [suit, setSuit] = useState(suitOf(s.me));
  return <Sheet title="Карта игрока" cta={<button class="btn pri big" type="submit" form="who" disabled={n.trim().length < 2}>Сохранить</button>}><form id="who" class="stack-v" onSubmit={(e) => { e.preventDefault(); run('prefs', { ava, suit: `s${suit}` }); run('name', { name: n }, close); }}>
    <div class="center"><Ava key={ava} ava={ava} s={96} class="pop face-big" /></div>
    <div class="avas" role="radiogroup" aria-label="Аватар">{Array.from({ length: AVAS }, (_, i) => <button type="button" role="radio" aria-checked={i === ava} aria-label={`Аватар ${i + 1}`} onClick={() => setAva(i)}><Ava ava={i} s={44} /></button>)}</div>
    <SuitPick value={suit} onChange={setSuit} />
    <label class="field-ic"><User size={17} /><input aria-label="Имя в игре" maxLength={14} autocomplete="nickname" value={n} placeholder="Имя, от 2 до 14 знаков" onInput={(e) => setN(e.target.value)} /></label></form></Sheet>;
}
function Pass() { const [p, setP] = useState(''), s = useS(); return <Sheet title="Пароль"><form class="stack-v" onSubmit={(e) => { e.preventDefault(); run('password', { pass: p }, () => { close(); toast('Пароль сохранён', 'good'); }); }}><div class="center"><small class="mut">Имя «{s.me.name}» и этот пароль откроют аккаунт на другом устройстве</small></div><label class="field-ic"><Lock size={17} /><input type="password" aria-label="Новый пароль" placeholder="Не короче 6 знаков" autocomplete="new-password" value={p} onInput={(e) => setP(e.target.value)} /></label><button class="btn pri big" disabled={p.length < 6} type="submit">Сохранить</button></form></Sheet>; }
function Login() { const [n, setN] = useState(''), [p, setP] = useState(''); return <Sheet title="Вход"><form class="stack-v" onSubmit={(e) => { e.preventDefault(); run('login', { name: n, pass: p }, () => { close(); sync(); }); }}><label class="field-ic"><User size={17} /><input aria-label="Имя в игре" placeholder="Имя в игре" autocomplete="username" value={n} onInput={(e) => setN(e.target.value)} /></label><label class="field-ic"><Lock size={17} /><input type="password" aria-label="Пароль" placeholder="Пароль" autocomplete="current-password" value={p} onInput={(e) => setP(e.target.value)} /></label><button class="btn pri big" type="submit" disabled={!n || !p}>Войти</button></form><Social /></Sheet>; }
const Meter = ({ t, v }) => <div class="meter"><span>{t}</span>{Array.from({ length: 5 }, (_, i) => <i class={i < v ? 'on' : ''} />)}</div>;
const Act = ({ i: I, t, off, onClick }) => <button type="button" class="act" disabled={off} onClick={onClick}><span><I size={23} /></span>{t}</button>;
// За столом любому можно бросить реакцию, она видна всем
const Quick = () => S.table && <div class="quickr"><small>Реакция за столом</small><div class="reacts">{Object.entries(REACT).map(([k, [e, t]]) => <button type="button" key={k} aria-label={t} onClick={() => { run('chat', { text: k }); close(); }}><span class="em">{e}</span></button>)}</div></div>;
function Player({ id, bot }) {
  const s = useS(), [p, setP] = useState(null), b = bot && s.info.bots.find((x) => x.id === bot);
  const load = () => call('profile', { id }).then(setP, close); useEffect(() => { if (id) load(); }, []);
  if (b) return <Sheet title={b.name}><div class="center"><Ava bot={b.id} s={92} class="pop" /><span class="lvl"><Bot size={13} />Бот</span><p>{b.about}</p></div>{b.style && <div class="meters"><Meter t="Доверчивость" v={b.style[0]} /><Meter t="Напор" v={b.style[1]} /><Meter t="Блеф" v={b.style[2]} /></div>}<Quick /><small class="mut note">С ботом нельзя дружить, переписываться и меняться фишками.</small></Sheet>;
  if (!p) return <Sheet title="Игрок"><div class="center"><span class="skel" /></div></Sheet>;
  const yes = p.friend === 'yes', can = s.table?.code || s.me.tour?.code;
  return <Sheet title={p.name}><div class="center"><Ava ava={p.ava} s={92} on={p.online} /><span class="lvl"><Star size={12} />Уровень {p.level}{p.plus && <Plus2 />}</span>{p.demo && <small class="mut">Тестовый друг: отвечает сам, за столом не играет</small>}</div>
    {p.friend !== 'me' && <div class="actrow">{yes ? <Act i={Check} t="В друзьях" off /> : p.friend === 'sent' ? <Act i={Check} t="Заявка ушла" off /> : <Act i={UserPlus} t={p.friend === 'in' ? 'Принять' : 'В друзья'} onClick={() => run('addFriend', { id }, load)} />}<Act i={MessageCircle} t="Написать" off={!yes} onClick={() => openDm(p)} /><Act i={Send} t="Дать фишки" off={!yes} onClick={() => openDm(p, true)} /><Act i={Spade} t="Позвать" off={!yes} onClick={() => (can ? run('invite', { id }, () => toast('Приглашение отправлено', 'good')) : open('create'))} /></div>}
    {p.friend !== 'me' && !yes && <small class="mut center">Сообщения, фишки и приглашения откроются, когда вы станете друзьями</small>}
    <div class="trip"><div><Hand size={18} /><b>{fmt(p.hands)}</b><small>раздач</small></div><div><Trophy size={18} /><b>{pct(p.wins, p.hands)}%</b><small>побед</small></div><div><Crown size={18} /><b>{fmt(p.tourWins)}</b><small>турниров</small></div></div>
    <Quick />{yes && <button type="button" class="btn quiet sm" onClick={() => run('delFriend', { id }, close)}>Убрать из друзей</button>}</Sheet>;
}
function Invite() {
  const s = useS(), code = s.table?.code || s.me.tour?.code, on = s.friends.list, [sent, setSent] = useState([]);
  return <Sheet title="Позвать друзей"><button type="button" class="bigcode" onClick={() => copy(code)}><span>{code}</span><small><Copy size={14} /> Скопировать код</small></button>{on.length > 0 && <div class="list">{on.map((f) => <div class="li"><Ava {...f} on={f.online} /><span class="lt"><b>{f.name}</b><small>{f.where}</small></span>{sent.includes(f.id) ? <Done t="" /> : <button type="button" class="btn get sm" onClick={() => run('invite', { id: f.id }, () => setSent([...sent, f.id]))}>Позвать</button>}</div>)}</div>}{!on.length && <small class="mut center">Друг вводит этот код на главном экране, кнопка с тремя точками</small>}</Sheet>;
}
const Help = () => { const s = useS(), v = s.table, sh = v?.mode === 'short' || v?.rule?.id === 'short', list = COMBOS.slice(); if (sh) [list[3], list[4]] = [list[4], list[3]]; return <Sheet title="Комбинации">{v?.rule ? <div class="card-l gift"><RuleTile id={v.rule.id} s={22} /><span class="lt"><b>{v.rule.name}</b><small>{v.rule.text}</small></span></div> : v && v.mode !== 'classic' ? <div class="card-l gift"><Fan id={v.mode} k="xs" /><span class="lt"><b>{v.modeName}</b><small>{s.info.modes[v.mode].text}</small></span></div> : null}<ol class="list combos">{list.map(([n, c], i) => <li class="li"><span class="pos">{i + 1}</span><span class="lt"><b>{n}</b></span><span class="minis">{c.map((x) => <Card c={x} k="xs" />)}</span></li>)}</ol>{s.layout === 'desk' && <small class="mut keys"><kbd>F</kbd> Fold <kbd>C</kbd> Check или Call <kbd>R</kbd> Raise</small>}</Sheet>; };
const Rules = () => { const s = useS(), won = s.me.stats.rules; return <Sheet title="Дурацкий покер"><div class="card-l gift"><Fan id="silly" k="xs" /><span class="lt"><b>Каждая раздача по-новому</b><span class="prog"><Bar v={won} n={13} /><small>{won}/13</small></span></span></div><div class="list rules">{s.info.rules.map((r) => <Li pic={<RuleTile id={r.id} />} title={r.name} sub={r.text} />)}</div></Sheet>; };
const Exit = () => { const t = S.table?.tour; return <Sheet title="Выйти?"><div class="center"><p>{t ? `Вы займёте ${t.left}-е место и не сможете вернуться.` : 'Поставленные фишки останутся в банке.'}</p></div><div class="pair"><button type="button" class="btn" onClick={() => { close(); run('leave'); }}>Выйти</button><button type="button" class="btn pri" onClick={close}>Остаться</button></div></Sheet>; };

export function Sheets() {
  const s = useS(), sh = s.sheet;
  if (s.tourEnd) { const e = s.tourEnd, done = () => set({ tourEnd: null }); return <Sheet title={e.name} onClose={done}><div class="center place">{e.prize ? <Fan cards={[49, 45, 41]} /> : <Fan id="duel" />}<strong>{e.place} место</strong><small class="mut">из {e.total}</small>{e.prize ? <span class="won">+{fmt(e.prize)}</span> : <small>В этот раз без приза</small>}</div><div class="pair"><button type="button" class="btn" onClick={done}>Закрыть</button>{e.again > 0 && s.me.chips >= e.again && <button type="button" class="btn pri" onClick={() => run('tourQuick', { buy: e.again }, () => { done(); set({ tab: 'tours' }); })}>Ещё раз</button>}</div></Sheet>; }
  if (s.invite) { const i = s.invite, done = () => set({ invite: null }); return <Sheet title="Приглашение" onClose={done}><div class="center"><Fan id="classic" /><p><b>{i.from}</b> зовёт играть</p></div><div class="pair"><button type="button" class="btn" onClick={done}>Не сейчас</button><button type="button" class="btn pri" onClick={() => { run('join', { code: i.code }, (r) => { close(); if (r.tour) set({ tab: 'tours' }); }); done(); }}>Войти</button></div></Sheet>; }
  if (!sh) return null;
  const W = { pack: Pack, plus: PlusSheet, ach: AchCard, item: Item, create: CreateTable, tourCreate: TourCreate, join: Join, name: Name, pass: Pass, login: Login, player: Player, invite: Invite, help: Help, rules: Rules, exit: Exit, dm: Dm, chat: ChatSheet }[sh.k];
  return <W key={sh.k + (sh.id || '')} {...sh} />;
}
const ChatSheet = () => <Sheet title="Чат" tall><ChatBox /></Sheet>;
