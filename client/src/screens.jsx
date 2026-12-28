import { useEffect, useState } from 'preact/hooks';
import { ChevronRight, UserPlus, Check } from 'lucide-preact';
import { useS, S, set, run, call, fmt, toast, plural, sync } from './store.js';
import { Ava, Bar, Card, Num, Row, Seg, Sheet, Switch, open, close } from './ui.jsx';
import { ChatBox, copy } from './table.jsx';

const seats = (n) => `${n} ${plural(n, 'место', 'места', 'мест')}`;
const clock = (ms) => { const s = Math.max(0, Math.ceil(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };
function useClock() { const [, t] = useState(0); useEffect(() => { const i = setInterval(() => t((x) => x + 1), 1000); return () => clearInterval(i); }, []); }

// ---------- Играть ----------
export function Play() {
  const s = useS(), me = s.me, { modes, stakes } = s.info, [stake, setStake] = useState(0), [busy, setBusy] = useState(false), mode = s.mode || 'silly';
  const buy = (x) => (mode === 'blitz' ? x.blitz : x.buy);
  const go = () => { setBusy(true); call('quick', { mode, stake }).catch(() => {}).finally(() => setBusy(false)); };
  return <div class="page play">
    <section class="modes" aria-label="Режимы">
      <h1 class="vh">Блеф: выберите режим</h1>
      {Object.entries(modes).map(([id, m]) => <article class={mode === id ? 'on' : ''}>
        <h2><button type="button" aria-expanded={mode === id} onClick={() => set({ mode: id })}>{m.name}</button></h2>
        {mode === id && <div class="mode-in">
          <p>{m.text}{id === 'silly' && <> <button type="button" class="link" onClick={() => open('rules')}>Все 13 правил</button></>}</p>
          <Seg label="Блайнды" value={stake} onChange={setStake} options={stakes.map((x) => [x.id, `${fmt(x.sb)}/${fmt(x.bb)}`, me.chips < buy(x)])} />
          <button type="button" class="btn ink big" disabled={busy || me.chips < buy(stakes[stake])} onClick={go}>Играть на <b>{fmt(buy(stakes[stake]))}</b></button>
        </div>}
      </article>)}
    </section>
    <div class="aside">
      {me.daily.ready && <section class="block daily"><h2>Бонус дня</h2><div class="days">{me.daily.list.map((p, i) => <span class={i < me.daily.streak % 7 ? 'was' : i === me.daily.streak % 7 ? 'now' : ''}>{fmt(p)}</span>)}</div><button type="button" class="btn ink" onClick={() => run('daily', {}, (r) => toast(`+${fmt(r.got)} фишек`, 'good'))}>Забрать {fmt(me.daily.list[me.daily.streak % 7])}</button></section>}
      {me.refill.ok && <section class="block"><h2>Фишки кончились</h2><p class="mut">Каждый час можно взять 2 000 фишек бесплатно.</p><button type="button" class="btn ink" disabled={me.refill.inMs > 0} onClick={() => run('refill', {}, (r) => toast(`+${fmt(r.got)} фишек`, 'good'))}>{me.refill.inMs > 0 ? `Через ${Math.ceil(me.refill.inMs / 60000)} мин` : 'Взять 2 000'}</button></section>}
      <section class="block"><h2>Свой стол</h2><div class="pair"><button type="button" class="btn" onClick={() => open('create')}>Создать</button><button type="button" class="btn" onClick={() => open('join')}>Войти по коду</button></div></section>
      <section class="block"><h2>Задания на сегодня</h2>{me.quests.map((q) => <div class="quest"><p>{q.text}</p>{q.got ? <span class="mut done"><Check size={16} /> получено</span> : q.n >= q.need ? <button type="button" class="btn ink sm" onClick={() => run('quest', { id: q.id }, (r) => toast(`+${fmt(r.got)} фишек`, 'good'))}>Забрать {fmt(q.prize)}</button> : <span class="mut">{q.n} из {q.need} · {fmt(q.prize)}</span>}<Bar v={q.n} n={q.need} /></div>)}</section>
    </div>
  </div>;
}

// ---------- Турниры ----------
export function Tours() {
  const s = useS(), T = s.tours, my = s.me.tour; useClock();
  const left = (c) => clock(c.startIn - (performance.now() - S.toursAt));
  const line = (c, title, sub) => <article class="tour">
    <div><h3>{title}</h3><p class="mut">{sub}</p></div>
    <div class="fund"><Num v={c.fund} /><small>призовой фонд</small></div>
    {c.in ? <button type="button" class="btn" onClick={() => run('tourLeave')}>Отменить</button> : <button type="button" class="btn ink" disabled={!!my || s.me.chips < c.buy} onClick={() => run('tourJoin', { id: c.id })}>{c.buy ? `Взнос ${fmt(c.buy)}` : 'Записаться'}</button>}
    {(c.in || c.kind === 'free') && <p class="when">{c.kind === 'own' ? <>Записались {c.count} из {c.size}: {c.names.join(', ')}</> : c.startIn ? <>Начало через {left(c)}{c.count ? `, записались: ${c.count}` : ''}</> : 'Ждём начала'}</p>}
    {c.in && c.kind === 'own' && <div class="pair"><button type="button" class="btn sm" onClick={() => copy(c.code)}>Код {c.code}</button><button type="button" class="btn sm" onClick={() => open('invite')}>Позвать друзей</button>{c.host && <button type="button" class="btn ink sm" onClick={() => run('tourStart')}>Начать</button>}</div>}
  </article>;
  return <div class="page tours">
    <h1>Турниры</h1>
    <section><h2>Каждые полчаса</h2>{line(T.free, T.free.modeName, `До ${T.free.size} игроков, призы за три места`)}</section>
    <section><h2>Быстрые, 6 игроков</h2>{T.quick.map((c) => line(c, `Первому ${fmt(c.prizes[0])}`, `Второму ${fmt(c.prizes[1])}. Старт сразу после записи, пустые места займут боты`))}</section>
    <section><h2>С друзьями</h2>{T.own.map((c) => line(c, c.name, `${c.modeName}, ${seats(c.size)}, организует ${c.hostName}`))}
      <div class="pair"><button type="button" class="btn ink" disabled={!!my} onClick={() => open('tourCreate')}>Создать турнир</button><button type="button" class="btn" onClick={() => open('join')}>Войти по коду</button></div></section>
  </div>;
}

// ---------- Друзья ----------
export function Friends() {
  const s = useS(), F = s.friends, [name, setName] = useState(''), [top, setTop] = useState(null), [scope, setScope] = useState('friends');
  useEffect(() => { call('top', { scope }, true).then(setTop, () => {}); }, [scope, F.list.length]);
  const add = (e) => { e.preventDefault(); if (name.trim()) run('addFriend', { name }, (r) => { toast(`Заявка отправлена: ${r.name}`, 'good'); setName(''); }); };
  return <div class="page friends">
    <h1>Друзья</h1>
    <div class="cols"><div>
      <form class="inline" onSubmit={add}><input aria-label="Имя игрока" placeholder="Имя игрока" maxLength={14} value={name} onInput={(e) => setName(e.target.value)} /><button class="btn ink" type="submit"><UserPlus size={18} /> Добавить</button></form>
      {F.incoming.map((f) => <div class="friend"><Ava {...f} /><div class="fi"><b>{f.name}</b><small>хочет в друзья</small></div><button type="button" class="btn ink sm" onClick={() => run('addFriend', { id: f.id })}>Принять</button><button type="button" class="btn sm" onClick={() => run('delFriend', { id: f.id })}>Нет</button></div>)}
      {F.list.map((f) => <div class="friend"><button type="button" class="fmain" onClick={() => openDm(f)}><Ava {...f} on={f.online} /><span class="fi"><b>{f.name}</b><small>{f.where}</small></span>{f.unread > 0 && <span class="badge">{f.unread}</span>}<ChevronRight size={18} /></button>{f.canJoin && !s.table && <button type="button" class="btn sm" onClick={() => run('joinFriend', { id: f.id })}>Подсесть</button>}</div>)}
      {F.outgoing.map((f) => <div class="friend"><Ava {...f} /><div class="fi"><b>{f.name}</b><small>ещё не ответил</small></div><button type="button" class="btn sm" onClick={() => run('delFriend', { id: f.id })}>Отозвать</button></div>)}
      {!F.list.length && !F.incoming.length && !F.outgoing.length && <p class="empty">Здесь появятся друзья. Скажите им своё имя в игре: <b>{s.me.name}</b>. После этого можно переписываться, передавать фишки и звать за свой стол.</p>}
    </div>
    <section class="top"><h2>Итог за неделю</h2><Seg label="Рейтинг" value={scope} onChange={setScope} options={[['friends', 'Друзья'], ['all', 'Все игроки']]} />
      <ol>{(top || []).map((p) => <li class={p.me ? 'me' : ''}><button type="button" onClick={() => open('player', { id: p.id })}><span>{p.name}</span><Num v={p.n} sign /></button></li>)}</ol>{top && !top.length && <p class="empty">На этой неделе ещё никто не играл.</p>}
    </section></div>
  </div>;
}
export const openDm = (f) => { set({ dm: { id: f.id, name: f.name, list: [] }, sheet: { k: 'dm' } }); call('dms', { id: f.id }, true).then((list) => S.dm?.id === f.id && set({ dm: { ...S.dm, list } }), () => {}); };
function Dm() {
  const s = useS(), d = s.dm, [text, setText] = useState(''), [gift, setGift] = useState(false), [sum, setSum] = useState(1000);
  if (!d) return null;
  const send = (e) => { e.preventDefault(); if (text.trim()) run('dm', { id: d.id, text }); setText(''); };
  const max = Math.min(s.me.chips, s.me.giftLeft);
  return <Sheet title={d.name}><div class="dm">
    <div class="msgs">{d.list.length ? d.list.slice().reverse().map((m) => <p key={m.id} class={`${m.a === s.me.id ? 'my' : ''} ${m.chips ? 'gift' : ''}`}>{m.chips ? <>{m.a === s.me.id ? 'Вы передали' : 'Вам передали'} <Num v={m.chips} /></> : m.text}{m.code && m.a !== s.me.id && <button type="button" class="btn sm" onClick={() => run('join', { code: m.code }, () => close())}>Войти, код {m.code}</button>}</p>) : <p class="mut none">Сообщений пока нет.</p>}</div>
    {gift ? <div class="giftbox"><Row label={`Сколько передать. Сегодня можно до ${fmt(max)}`}><Seg label="Сумма" value={sum} onChange={setSum} options={[500, 1000, 5000, 10000].map((n) => [n, fmt(n), n > max])} /></Row><div class="pair"><button type="button" class="btn" onClick={() => setGift(false)}>Назад</button><button type="button" class="btn ink" disabled={sum > max} onClick={() => run('gift', { id: d.id, amount: sum }, () => setGift(false))}>Передать {fmt(sum)}</button></div></div>
      : <><form class="inline" onSubmit={send}><input aria-label="Сообщение" placeholder="Сообщение" maxLength={300} value={text} onInput={(e) => setText(e.target.value)} /><button class="btn ink" type="submit">Отправить</button></form>
        <div class="pair"><button type="button" class="btn sm" onClick={() => setGift(true)}>Передать фишки</button>{(s.table?.code || s.me.tour?.code) && <button type="button" class="btn sm" onClick={() => run('invite', { id: d.id })}>Позвать к себе</button>}<button type="button" class="btn sm quiet" onClick={() => open('player', { id: d.id })}>Профиль</button></div></>}
  </div></Sheet>;
}

// ---------- Кабинет ----------
export function Cabinet() {
  const s = useS(), me = s.me, st = me.stats, [hist, setHist] = useState(null), [part, setPart] = useState('stats');
  useEffect(() => { if (part === 'hist') call('history', {}, true).then(setHist, () => {}); }, [part, me.chips]);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) + '%' : '—'), shop = (k) => Object.entries(s.info.shop).filter(([id]) => id.startsWith(k));
  return <div class="page cab">
    <header class="prof"><Ava name={me.name} ava={me.ava} big /><div><h1>{me.name}</h1><p class="mut">Уровень {me.level}. До следующего {me.xpNeed - me.xp} {plural(me.xpNeed - me.xp, 'очко', 'очка', 'очков')}</p><Bar v={me.xp} n={me.xpNeed} /></div><button type="button" class="btn sm" onClick={() => open('name')}>Изменить</button></header>
    <Seg tight label="Раздел кабинета" value={part} onChange={setPart} options={[['stats', 'Статистика'], ['ach', 'Награды'], ['shop', 'Карты'], ['hist', 'История'], ['set', 'Настройки']]} />
    {part === 'stats' && <section class="stats">
      <dl><div><dt>Раздач</dt><dd>{fmt(st.hands)}</dd></div><div><dt>Выиграно</dt><dd>{pct(st.wins, st.hands)}</dd></div><div><dt>Побед на вскрытии</dt><dd>{pct(st.showWins, st.shows)}</dd></div><div><dt>Без вскрытия</dt><dd>{fmt(st.bluff)}</dd></div><div><dt>Крупнейший банк</dt><dd>{fmt(st.bigpot)}</dd></div><div><dt>Итог за всё время</dt><dd><Num v={st.net} sign /></dd></div><div><dt>Турниров</dt><dd>{fmt(st.tours)}</dd></div><div><dt>Из них первых мест</dt><dd>{fmt(st.tourWins)}</dd></div></dl>
      <div class="bestc"><h2>Лучшая комбинация</h2>{st.best ? <><div class="hand">{st.best.cards.map((c) => <Card c={c} k="md" />)}</div><p>{st.best.name}</p></> : <p class="empty">Выиграйте на вскрытии, и она появится здесь.</p>}</div></section>}
    {part === 'ach' && <section class="achs">{me.ach.map((a) => <div class={`quest ${a.got ? 'got' : ''}`}><p><b>{a.name}</b><small>{a.text}</small></p>{a.got ? <span class="mut done"><Check size={16} /> получено</span> : a.n >= a.need ? <button type="button" class="btn ink sm" onClick={() => run('achieve', { id: a.id }, (r) => toast(`+${fmt(r.got)} фишек`, 'good'))}>Забрать {fmt(a.prize)}</button> : <span class="mut">{a.need > 1 ? `${fmt(a.n)} из ${fmt(a.need)} · ` : ''}{fmt(a.prize)}</span>}<Bar v={a.n} n={a.need} /></div>)}</section>}
    {part === 'shop' && <section class="shop">{[['back', 'Рубашка'], ['face', 'Лицо']].map(([k, t]) => <><h2>{t}</h2><div class="goods">{shop(k).map(([id, it]) => { const v = id.split(':')[1], own = me.items.includes(id), on = me[k] === v; return <button type="button" class={on ? 'on' : ''} disabled={!own && me.chips < it.price} onClick={() => run('buy', { id }, () => !own && toast(`Куплено: ${it.name.toLowerCase()}`, 'good'))}><span class={k === 'face' ? `f-${v}` : ''}>{k === 'back' ? <Card c={-1} back={v} k="md" /> : <Card c={41} k="md" />}</span><b>{it.name}</b><small>{on ? 'выбрана' : own ? 'выбрать' : fmt(it.price)}</small></button>; })}</div></>)}</section>}
    {part === 'hist' && <section class="hist">{hist?.map((h) => <div class="hrow"><span class="minis">{h.cards.slice(0, 4).map((c) => <Card c={c} k="xs" />)}</span><p><b>{h.title}</b><small>{h.note}</small></p><Num v={h.delta} sign class={h.delta > 0 ? 'plus' : ''} /></div>)}{hist && !hist.length && <p class="empty">Сыграйте первую раздачу, и она появится здесь.</p>}</section>}
    {part === 'set' && <Settings />}
  </div>;
}
function Settings() {
  const s = useS(), p = s.me.prefs, up = (d) => run('prefs', d);
  return <section class="sets">
    <Row label="Тема"><Seg label="Тема" value={p.theme || 'auto'} onChange={(v) => up({ theme: v })} options={[['auto', 'Как в системе'], ['light', 'Светлая'], ['dark', 'Тёмная']]} /></Row>
    <Row label="Экран">{s.big ? <Seg label="Экран" value={s.view} onChange={(v) => set({ view: v })} options={[['auto', 'Компьютер'], ['port', 'Телефон'], ['land', 'Телефон боком']]} /> : <Seg label="Экран" value={s.rot} onChange={(v) => set({ rot: v })} options={[[false, 'Как держу'], [true, 'Повернуть']]} />}</Row>
    <Switch label="Звук" value={p.sound !== false} onChange={(v) => up({ sound: v })} />
    <Switch label="Четыре цвета мастей" value={p.four} onChange={(v) => up({ four: v })} />
    <Switch label="Подсказывать комбинацию" value={p.hint !== false} onChange={(v) => up({ hint: v })} />
    <Row label="Аккаунт"><p class="mut">{s.me.hasPass ? 'Пароль задан. Войти можно с любого устройства по имени и паролю.' : 'Задайте пароль, чтобы входить с других устройств и не потерять фишки.'}</p><div class="pair"><button type="button" class="btn" onClick={() => open('pass')}>{s.me.hasPass ? 'Сменить пароль' : 'Задать пароль'}</button><button type="button" class="btn" onClick={() => open('login')}>Войти в другой</button>{s.me.hasPass && <button type="button" class="btn quiet" onClick={() => run('logout', {}, sync)}>Выйти</button>}</div></Row>
    <p class="mut fine">Фишки игровые: их нельзя купить или обменять на деньги.</p>
  </section>;
}

// ---------- Окна ----------
const COMBOS = [['Роял-флеш', [48, 44, 40, 36, 32]], ['Стрит-флеш', [29, 25, 21, 17, 13]], ['Каре', [40, 41, 42, 43, 9]], ['Фулл-хаус', [44, 45, 46, 20, 21]], ['Флеш', [49, 37, 29, 17, 5]], ['Стрит', [36, 33, 30, 27, 20]], ['Тройка', [28, 29, 30, 47, 8]], ['Две пары', [48, 49, 24, 26, 15]], ['Пара', [40, 42, 33, 19, 4]], ['Старшая карта', [48, 37, 30, 15, 4]]];
function CreateTable() {
  const s = useS(), [d, setD] = useState({ mode: s.mode || 'silly', stake: 0, bots: 3, level: 'normal' }), up = (k) => (v) => setD({ ...d, [k]: v }), st = s.info.stakes[d.stake], max = d.mode === 'duel' ? 1 : 5;
  const buy = d.mode === 'blitz' ? st.blitz : st.buy, bots = Math.min(d.bots, max);
  return <Sheet title="Свой стол"><Row label="Режим"><Seg wrap label="Режим" value={d.mode} onChange={up('mode')} options={Object.entries(s.info.modes).map(([k, m]) => [k, m.name])} /></Row>
    <Row label="Блайнды"><Seg label="Блайнды" value={d.stake} onChange={up('stake')} options={s.info.stakes.map((x) => [x.id, `${fmt(x.sb)}/${fmt(x.bb)}`, s.me.chips < x.buy])} /></Row>
    <Row label="Боты"><Seg label="Боты" value={bots} onChange={up('bots')} options={Array.from({ length: max + 1 }, (_, i) => [i, i || 'Нет'])} /></Row>
    {bots > 0 && <Row label="Сила ботов"><Seg label="Сила ботов" value={d.level} onChange={up('level')} options={[['easy', 'Слабые'], ['normal', 'Средние'], ['hard', 'Сильные']]} /></Row>}
    <button type="button" class="btn ink big" disabled={s.me.chips < buy} onClick={() => run('create', { ...d, bots }, (r) => { close(); toast(`Код стола: ${r.code}`); })}>Открыть и сесть с <b>{fmt(buy)}</b></button></Sheet>;
}
function TourCreate() {
  const s = useS(), [d, setD] = useState({ name: '', mode: 'silly', buy: 500, size: 6, speed: 'fast', bots: true }), up = (k) => (v) => setD({ ...d, [k]: v });
  return <Sheet title="Новый турнир"><Row label="Название"><input aria-label="Название" maxLength={24} placeholder={`Турнир ${s.me.name}`} value={d.name} onInput={(e) => up('name')(e.target.value)} /></Row>
    <Row label="Режим"><Seg wrap label="Режим" value={d.mode} onChange={up('mode')} options={Object.entries(s.info.modes).filter(([k]) => k !== 'duel').map(([k, m]) => [k, m.name])} /></Row>
    <Row label="Игроков"><Seg label="Игроков" value={d.size} onChange={up('size')} options={[2, 4, 6, 12, 18].map((n) => [n, n])} /></Row>
    <Row label="Взнос"><Seg label="Взнос" value={d.buy} onChange={up('buy')} options={[0, 500, 1000, 5000, 10000].map((n) => [n, n ? fmt(n) : 'Нет', n > s.me.chips])} /></Row>
    <Row label="Рост блайндов"><Seg label="Рост блайндов" value={d.speed} onChange={up('speed')} options={[['fast', 'Каждые 1,5 мин'], ['normal', 'Каждые 3,5 мин']]} /></Row>
    <Switch label="Пустые места займут боты" value={d.bots} onChange={up('bots')} />
    <button type="button" class="btn ink big" onClick={() => run('tourCreate', d, (r) => { close(); set({ tab: 'tours' }); toast(`Код турнира: ${r.code}`); })}>Создать и записаться</button></Sheet>;
}
function Join() { const [c, setC] = useState(''); return <Sheet title="Войти по коду"><form onSubmit={(e) => { e.preventDefault(); run('join', { code: c }, (r) => { close(); if (r.tour) set({ tab: 'tours' }); }); }}><input class="codein" aria-label="Код из 5 цифр" inputMode="numeric" autocomplete="off" maxLength={5} placeholder="00000" value={c} onInput={(e) => setC(e.target.value.replace(/\D/g, ''))} /><button class="btn ink big" disabled={c.length < 5} type="submit">Войти</button></form></Sheet>; }
function Name({ first }) {
  const s = useS(), [n, setN] = useState(first ? '' : s.me.name), [ava, setAva] = useState(s.me.ava), done = () => first || close();
  return <Sheet title={first ? 'Как вас зовут?' : 'Профиль'} onClose={first ? () => run('name', { name: s.me.name }) : close}><form onSubmit={(e) => { e.preventDefault(); if (ava !== s.me.ava) run('prefs', { ava }); run('name', { name: n }, done); }}>
    <Row label="Имя в игре"><input aria-label="Имя в игре" maxLength={14} autocomplete="nickname" value={n} placeholder="От 2 до 14 знаков" onInput={(e) => setN(e.target.value)} /></Row>
    <div class="avas" role="radiogroup" aria-label="Цвет">{Array.from({ length: 8 }, (_, i) => <button type="button" role="radio" aria-checked={i === ava} aria-label={`Цвет ${i + 1}`} onClick={() => setAva(i)}><Ava name={n || 'Б'} ava={i} /></button>)}</div>
    <button class="btn ink big" type="submit" disabled={n.trim().length < 2}>{first ? 'Начать с 10 000 фишек' : 'Сохранить'}</button>{first && <button type="button" class="btn quiet" onClick={() => open('login')}>У меня уже есть аккаунт</button>}</form></Sheet>;
}
function Pass() { const [p, setP] = useState(''), s = useS(); return <Sheet title="Пароль"><form onSubmit={(e) => { e.preventDefault(); run('password', { pass: p }, () => { close(); toast('Пароль сохранён', 'good'); }); }}><p class="mut">Для входа с другого устройства понадобятся имя «{s.me.name}» и этот пароль.</p><Row label="Новый пароль"><input type="password" aria-label="Новый пароль" autocomplete="new-password" value={p} onInput={(e) => setP(e.target.value)} /></Row><button class="btn ink big" disabled={p.length < 6} type="submit">Сохранить</button></form></Sheet>; }
function Login() { const [n, setN] = useState(''), [p, setP] = useState(''); return <Sheet title="Вход"><form onSubmit={(e) => { e.preventDefault(); run('login', { name: n, pass: p }, () => { close(); sync(); }); }}><Row label="Имя в игре"><input aria-label="Имя в игре" autocomplete="username" value={n} onInput={(e) => setN(e.target.value)} /></Row><Row label="Пароль"><input type="password" aria-label="Пароль" autocomplete="current-password" value={p} onInput={(e) => setP(e.target.value)} /></Row><button class="btn ink big" type="submit" disabled={!n || !p}>Войти</button></form></Sheet>; }
function Player({ id, bot }) {
  const s = useS(), [p, setP] = useState(null), b = bot && s.info.bots.find((x) => x.id === bot);
  const load = () => call('profile', { id }).then(setP, close); useEffect(() => { if (id) load(); }, []);
  if (b) return <Sheet title={b.name}><p class="lead">{b.about}</p><p class="mut">Это бот. Он видит только то, что видели бы вы на его месте.</p></Sheet>;
  if (!p) return <Sheet title="Игрок"><p class="mut">Загружаем…</p></Sheet>;
  return <Sheet title={p.name}><p class="mut">Уровень {p.level}</p><dl class="mini"><div><dt>Раздач</dt><dd>{fmt(p.hands)}</dd></div><div><dt>Выиграно</dt><dd>{p.hands ? Math.round((p.wins / p.hands) * 100) + '%' : '—'}</dd></div><div><dt>Турниров выиграно</dt><dd>{fmt(p.tourWins)}</dd></div></dl>{p.best && <p>Лучшая комбинация: {p.best.name.toLowerCase()}</p>}
    {p.friend === 'no' || p.friend === 'in' ? <button type="button" class="btn ink big" onClick={() => run('addFriend', { id }, load)}>{p.friend === 'in' ? 'Принять в друзья' : 'Добавить в друзья'}</button> : p.friend === 'sent' ? <p class="mut">Заявка отправлена</p> : p.friend === 'yes' ? <div class="pair"><button type="button" class="btn ink" onClick={() => openDm(p)}>Написать</button><button type="button" class="btn quiet" onClick={() => run('delFriend', { id }, close)}>Убрать из друзей</button></div> : null}</Sheet>;
}
function Invite() {
  const s = useS(), code = s.table?.code || s.me.tour?.code, on = s.friends.list, [sent, setSent] = useState([]);
  return <Sheet title="Позвать друзей"><button type="button" class="bigcode" onClick={() => copy(code)}>{code}<small>Нажмите, чтобы скопировать код</small></button>{on.map((f) => <div class="friend"><Ava {...f} on={f.online} /><div class="fi"><b>{f.name}</b><small>{f.where}</small></div><button type="button" class="btn sm" disabled={sent.includes(f.id)} onClick={() => run('invite', { id: f.id }, () => setSent([...sent, f.id]))}>{sent.includes(f.id) ? 'Позвали' : 'Позвать'}</button></div>)}{!on.length && <p class="mut">Продиктуйте этот код: его вводят на главном экране, кнопка «Войти по коду».</p>}</Sheet>;
}
const Help = () => { const s = useS(), v = s.table, short = v?.mode === 'short' || v?.rule?.id === 'short', list = COMBOS.slice(); if (short) [list[3], list[4]] = [list[4], list[3]]; return <Sheet title="Комбинации">{v?.rule && <p class="lead"><b>{v.rule.name}.</b> {v.rule.text}</p>}{v && !v.rule && v.mode !== 'classic' && <p class="lead">{s.info.modes[v.mode].text}</p>}<ol class="combos">{list.map(([n, c]) => <li><span>{n}</span><span class="minis">{c.map((x) => <Card c={x} k="xs" />)}</span></li>)}</ol>{s.layout === 'desk' && <p class="mut">С клавиатуры: F — пас, C — чек или колл, R — рейз.</p>}</Sheet>; };
const Rules = () => { const s = useS(), won = s.me.stats.rules; return <Sheet title="Правила «Дурацкого»"><p class="mut">Правило меняется каждую раздачу и не повторяется, пока не выпадут все. Вы победили при {won} из 13.</p><dl class="rules">{s.info.rules.map((r) => <div><dt>{r.name}</dt><dd>{r.text}</dd></div>)}</dl></Sheet>; };
const Exit = () => { const t = S.table?.tour; return <Sheet title="Выйти сейчас?"><p>{t ? `Вы займёте ${t.left}-е место и не сможете вернуться в этот турнир.` : 'Фишки, которые вы уже поставили, останутся в банке. Остальные вернутся на счёт.'}</p><div class="pair"><button type="button" class="btn" onClick={() => { close(); run('leave'); }}>Выйти</button><button type="button" class="btn ink" onClick={close}>Остаться</button></div></Sheet>; };

export function Sheets() {
  const s = useS(), sh = s.sheet;
  if (s.tourEnd) { const e = s.tourEnd, done = () => set({ tourEnd: null }); return <Sheet title={e.name} onClose={done}><div class="place"><strong>{e.place}</strong><span>место из {e.total}</span></div><p class="lead">{e.prize ? `Приз ${fmt(e.prize)} фишек` : 'В этот раз без приза'}</p><div class="pair"><button type="button" class="btn" onClick={done}>Закрыть</button>{e.again > 0 && s.me.chips >= e.again && <button type="button" class="btn ink" onClick={() => run('tourQuick', { buy: e.again }, () => { done(); set({ tab: 'tours' }); })}>Сыграть ещё</button>}</div></Sheet>; }
  if (s.invite) { const i = s.invite, done = () => set({ invite: null }); return <Sheet title={`${i.from} зовёт играть`} onClose={done}><p class="mut">Код {i.code}</p><div class="pair"><button type="button" class="btn" onClick={done}>Не сейчас</button><button type="button" class="btn ink" onClick={() => { run('join', { code: i.code }, (r) => { close(); if (r.tour) set({ tab: 'tours' }); }); done(); }}>Войти</button></div></Sheet>; }
  if (!sh) return s.me.fresh ? <Name first key="first" /> : null;
  const W = { create: CreateTable, tourCreate: TourCreate, join: Join, name: Name, pass: Pass, login: Login, player: Player, invite: Invite, help: Help, rules: Rules, exit: Exit, dm: Dm, chat: () => <Sheet title="Чат"><ChatBox /></Sheet> }[sh.k];
  return <W key={sh.k + (sh.id || '')} {...sh} />;
}
