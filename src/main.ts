import './style.css';
import {
  ASSUMPTIONS,
  CONTRACTOR,
  FUNNELS,
  LAUNCH,
  PERIODS,
  SPEED,
  TIMING,
  type FunnelId,
  type Period,
  type PeriodId,
} from './data';
import {
  type LoadStatus,
  contactsPerHot,
  eveningConcurrent,
  growthPercent,
  launchHours,
  loadPerManager,
  neededOnShift,
  paidRatio,
  staffing,
  statusOf,
  workHours,
} from './calc';

type Scenario = 'period' | 'launch';

const state = {
  period: 'aug' as PeriodId,
  funnel: 'warm' as FunnelId,
  scenario: 'period' as Scenario,
  onShift: 7,
};

const $ = <T extends HTMLElement = HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`нет элемента ${sel}`);
  return el;
};

const nf = (n: number, digits = 0) =>
  n.toLocaleString('ru-RU', { minimumFractionDigits: digits, maximumFractionDigits: digits });

const DATIVE: Record<PeriodId, string> = { jun: 'июню', jul: 'июлю', aug: 'августу' };
const periodIndex = () => PERIODS.findIndex((p) => p.id === state.period);
const currentPeriod = (): Period => PERIODS[periodIndex()];
const august = PERIODS[PERIODS.length - 1];

// Цифры, на которых строится решение: считаем один раз по августу
const AUG_HOURS = workHours(august.contacts);
const AUG_ON_SHIFT = neededOnShift(AUG_HOURS);
const AUG_STAFF = staffing(AUG_ON_SHIFT);
const GROWTH_JUN_JUL = growthPercent(PERIODS[0].contacts, PERIODS[1].contacts);
const GROWTH_JUL_AUG = growthPercent(PERIODS[1].contacts, PERIODS[2].contacts);
const PAID_RATIO = Math.round(paidRatio(FUNNELS.hot.stages[2].value, FUNNELS.warm.stages[2].value));

/* ---------- переключатель периода ---------- */
function renderPeriodSwitch() {
  $('#period-switch').innerHTML = PERIODS.map(
    (p) => `<button type="button" data-period="${p.id}" aria-pressed="${p.id === state.period}">${p.label}</button>`,
  ).join('');
}

/* ---------- 1. hero ---------- */
function renderHero() {
  $('#hero-stats').innerHTML = `
    <div class="stat"><b class="num">${AUG_STAFF.base52}</b><span>человек в штате при графике 5/2</span></div>
    <div class="stat"><b class="num">${AUG_STAFF.withReserve}</b><span>с запасом на отпуска, болезни и пики</span></div>
    <div class="stat"><b class="num">${SPEED.medianFirstTouch}</b><span>медиана первого ответа сейчас</span></div>
    <div class="stat"><b class="num">15 мин</b><span>цель для горячей заявки</span></div>`;
}

/* ---------- 2. динамика ---------- */
function renderDynamics() {
  const idx = periodIndex();
  const p = currentPeriod();
  const prev = idx > 0 ? PERIODS[idx - 1] : null;
  const hours = workHours(p.contacts);
  const delta = (cur: number, before: number | undefined, unit = '') => {
    if (before === undefined) return `<i class="flat">первый месяц наблюдения</i>`;
    const d = growthPercent(before, cur);
    return `<i>▲ +${d} % к ${DATIVE[PERIODS[idx - 1].id]}${unit}</i>`;
  };
  $('#dyn-lead').textContent = `Показаны данные за ${p.label.toLowerCase()} 2026. Переключатель периода сверху меняет карточки, график и нагрузку в расчёте штата.`;
  $('#kpis').innerHTML = `
    <div class="kpi"><small>Новые тёплые контакты в день</small><b class="num">${nf(p.contacts)}</b>${delta(p.contacts, prev?.contacts)}</div>
    <div class="kpi"><small>Горячие заявки в день</small><b class="num">${nf(p.hot)}</b>${delta(p.hot, prev?.hot)}</div>
    <div class="kpi"><small>Тёплых контактов на одну горячую заявку</small><b class="num">${nf(contactsPerHot(p.contacts, p.hot), 1)}</b><i class="flat">контактов на заявку</i></div>
    <div class="kpi"><small>Полезной работы в день</small><b class="num">${nf(hours, 0)} ч</b><i class="flat">≈ ${neededOnShift(hours)} менеджеров в смене</i></div>`;

  const col = (key: 'contacts' | 'hot', title: string, cls: string) => {
    const max = Math.max(...PERIODS.map((x) => x[key]));
    return `<div class="chart__col ${cls}"><h3>${title}</h3><div class="chart__bars">${PERIODS.map(
      (x) => `<button type="button" class="bar" data-period="${x.id}" aria-pressed="${x.id === state.period}" aria-label="${x.label}: ${x[key]}">
        <span class="bar__val num">${x[key]}</span>
        <span class="bar__fill" style="height:${Math.round((x[key] / max) * 100) * 0.78}%"></span>
        <span class="bar__lbl">${x.label}</span></button>`,
    ).join('')}</div></div>`;
  };
  $('#chart').innerHTML = col('contacts', 'Тёплые контакты в день', '') + col('hot', 'Горячие заявки в день', 'chart__col--hot');
  $('#launch-note').textContent =
    `В дни живого запуска (обычно ${LAUNCH.durationDays} дня) приходит в среднем ${LAUNCH.avgContacts} новых контактов в день, пик — ${LAUNCH.peakContacts}; пик горячих заявок — ${LAUNCH.peakHot} за день. Это ≈ ${nf(LAUNCH.avgContacts / august.contacts, 1)} × августовского потока.`;
}

/* ---------- 3. когда и как быстро ---------- */
function renderTiming() {
  const from = (TIMING.eveningFrom / 24) * 100;
  const w = ((TIMING.eveningTo - TIMING.eveningFrom) / 24) * 100;
  const share = Math.round(TIMING.eveningShare * 100);
  const timeShare = Math.round(w);
  const evening = eveningConcurrent(AUG_HOURS);
  const row = (label: string, v: number, warn = false) =>
    `<div class="speed__row"><span>${label}</span><b>${v} %</b><div class="speed__track"><i class="${warn ? 'warn' : ''}" style="width:${v}%"></i></div></div>`;
  $('#timing-body').innerHTML = `
    <div class="cols">
      <div class="card">
        <div class="big num">${share} %</div>
        <p>контактов приходят с 18:30 до 22:30 — это всего ${timeShare} % суток. Отдел работает ${TIMING.daysPerWeek} дней в неделю.</p>
        <div class="day" role="img" aria-label="Вечернее окно 18:30–22:30 на шкале суток"><div class="day__ev" style="left:${from}%;width:${w}%"></div></div>
        <div class="day__ticks"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:30–22:30</span><span>24:00</span></div>
        <p class="note">В августе это ≈ ${nf(AUG_HOURS * TIMING.eveningShare, 0)} из ${nf(AUG_HOURS, 0)} часов работы за 4 вечерних часа, то есть ≈ ${Math.round(evening)} человек одновременно.</p>
      </div>
      <div class="card">
        <h3>Скорость первого ответа сейчас</h3>
        <div class="big num" style="margin:8px 0">${SPEED.medianFirstTouch}</div>
        <div class="speed">
          ${row('получают ответ за 15 минут', SPEED.within15min, true)}
          ${row('получают ответ за 3 рабочих часа', SPEED.within3h, true)}
          ${row('сообщений, где сначала отвечает только автоматика', SPEED.botOnly)}
        </div>
        <p class="note">У подрядчика ${CONTRACTOR.staff} менеджеров, в смене в среднем ${nf(CONTRACTOR.avgOnShift, 1)} — больше, чем нужно по расчёту (${AUG_ON_SHIFT}). Значит, не хватает не людей, а работы с вечерним пиком.</p>
      </div>
    </div>`;
}

/* ---------- 4. воронка ---------- */
function renderFunnel() {
  $('#funnel-switch').innerHTML = (Object.keys(FUNNELS) as FunnelId[])
    .map((id) => `<button type="button" data-funnel="${id}" aria-pressed="${id === state.funnel}">${FUNNELS[id].title}</button>`)
    .join('');
  const f = FUNNELS[state.funnel];
  const rows = f.stages
    .map((s, i) => {
      const prev = i === 0 ? 100 : f.stages[i - 1].value;
      const conv = i === 0 ? '' : `<div class="fn__conv">${Math.round((s.value / prev) * 100)} % от предыдущего этапа</div>`;
      return `<div class="fn__row"><div class="fn__head"><span>${s.name}</span><b class="num">${s.value} из 100</b></div>
        <div class="fn__track"><div class="fn__fill" style="width:${s.value}%"></div></div>${conv}</div>`;
    })
    .join('');
  const paid = f.stages[2].value;
  const take =
    state.funnel === 'warm'
      ? `Из 100 тёплых контактов полностью платят ${paid}. Большая потеря — между диалогом (${f.stages[0].value}) и заказом (${f.stages[1].value}): тут решает скорость и качество ответа.`
      : `Из 100 горячих заявок полностью платят ${paid} — в ${PAID_RATIO} раз больше, чем из тёплых (7). Горячие заявки нельзя оставлять на утро: их нужно брать в работу за 15 минут.`;
  $('#funnel-body').innerHTML = `<p class="lead">${f.base}</p><div class="fn fn--${state.funnel}">${rows}</div><div class="fn__take">${take}</div>`;
}

/* ---------- 5. штат ---------- */
const STATUS_TEXT: Record<LoadStatus, { name: string; text: string }> = {
  deficit: { name: 'Дефицит', text: 'Людей не хватает: нагрузка выше 7 полезных часов, ответы будут задерживаться, вечерний поток начнёт копиться.' },
  balance: { name: 'Баланс', text: 'Нагрузка 6–7 полезных часов на человека: поток закрывается, но без запаса на больничные и всплески.' },
  reserve: { name: 'Резерв', text: 'Нагрузка ниже 6 часов: есть запас на вечерние пики, но часть оплаченного времени простаивает.' },
};

function scenarioHours(): number {
  return state.scenario === 'launch' ? launchHours() : workHours(currentPeriod().contacts);
}

function renderStaff() {
  const hours = scenarioHours();
  const need = neededOnShift(hours);
  const min = 3;
  const max = 18;
  const n = state.onShift;
  const load = loadPerManager(hours, n);
  const status = statusOf(load);
  const label = state.scenario === 'launch' ? 'день запуска' : currentPeriod().label.toLowerCase();
  const markLeft = Math.min(load, 10) * 10;
  $('#staff-body').innerHTML = `
    <div class="scen" role="group" aria-label="Сценарий нагрузки">
      <span class="scen__lbl">Нагрузка:</span>
      <div class="seg">
        <button type="button" data-scenario="period" aria-pressed="${state.scenario === 'period'}">Обычный день (${currentPeriod().label.toLowerCase()})</button>
        <button type="button" data-scenario="launch" aria-pressed="${state.scenario === 'launch'}">День запуска</button>
      </div>
    </div>
    <div class="cols">
      <div class="card">
        <div class="slider">
          <div class="slider__top"><label for="onshift"><b>Менеджеров в смене</b></label><span class="slider__n num" id="onshift-val">${n}</span></div>
          <input type="range" id="onshift" min="${min}" max="${max}" step="1" value="${n}" aria-describedby="status-text" />
          <div class="ticks"><span>${min}</span><span>как у подрядчика: ${nf(CONTRACTOR.avgOnShift, 1)}</span><span>${max}</span></div>
        </div>
        <div class="meter" role="img" aria-label="Шкала нагрузки на человека">
          <i></i><i></i><i></i><span class="meter__mark" id="meter-mark" style="left:${markLeft}%"></span>
        </div>
        <div class="meter__lbl"><span>0–6 ч: резерв</span><span>6–7</span><span>7+ ч: дефицит</span></div>
        <p style="margin-top:16px"><span class="status status--${status}" id="status-pill">${STATUS_TEXT[status].name}</span></p>
        <p><b class="num" id="load-val">${nf(load, 1)}</b> полезных часа на человека за смену (норма — до ${ASSUMPTIONS.usefulHoursPerShift}).</p>
        <p class="note" id="status-text">${STATUS_TEXT[status].text}</p>
      </div>
      <div class="card">
        <h3>Расчёт: ${label}</h3>
        <p class="note" style="margin-top:6px">Полезной работы в день: <b class="num">${nf(hours, 1)} ч</b>. Один менеджер даёт ${ASSUMPTIONS.usefulHoursPerShift} ч за смену. Нужно в смене: <b class="num">${nf(hours / ASSUMPTIONS.usefulHoursPerShift, 1)}</b> → <b class="num">${need}</b>.</p>
        <div class="staff" id="staff-cards"></div>
        <p class="note" id="staff-note"></p>
      </div>
    </div>`;
  updateLive();
}

function updateLive() {
  const hours = scenarioHours();
  const n = state.onShift;
  const load = loadPerManager(hours, n);
  const status = statusOf(load);
  const st = staffing(n);
  $('#onshift-val').textContent = String(n);
  $('#meter-mark').style.left = `${Math.min(load, 10) * 10}%`;
  const pill = $('#status-pill');
  pill.className = `status status--${status}`;
  pill.textContent = STATUS_TEXT[status].name;
  $('#load-val').textContent = nf(load, 1);
  $('#status-text').textContent = STATUS_TEXT[status].text;
  $('#staff-cards').innerHTML = `
    <div class="staff__c"><b class="num">${st.minimum}</b><span>минимум: 6 смен в неделю</span></div>
    <div class="staff__c staff__c--main"><b class="num">${st.base52}</b><span>базовый штат, график 5/2</span></div>
    <div class="staff__c"><b class="num">${st.withReserve}</b><span>с запасом ${ASSUMPTIONS.reserveShare * 100} %</span></div>`;
  $('#staff-note').textContent = `Для ${n} в смене: ${n} × ${TIMING.daysPerWeek} дней = ${st.shiftsPerWeek} смен в неделю; делим на 6 или 5 смен на человека. Вечером (18:30–22:30) одновременно нужно ≈ ${Math.round(eveningConcurrent(hours))} человек.`;
}

/* ---------- 6. план ---------- */
function renderPlan() {
  const growth = `${GROWTH_JUN_JUL}–${GROWTH_JUL_AUG} %`;
  $('#plan-body').innerHTML = `
    <div class="steps">
      <div class="step"><h3>Месяц 1. Пилот рядом с подрядчиком</h3><p>Набрать вечернюю смену и ввести правило «горячая заявка — ответ за 15 минут». Подрядчик продолжает работать, сравниваем скорость и оплаты.</p></div>
      <div class="step"><h3>Месяц 2–3. Довести до ${AUG_STAFF.base52}</h3><p>Набрать до ${AUG_STAFF.base52} человек (${AUG_STAFF.withReserve} с запасом), сдвинуть смены на 18:30–22:30. Первый ответ людьми, не автоматикой.</p></div>
      <div class="step"><h3>Дальше. Подрядчик только на пики</h3><p>На 2 дня запуска нужно ≈ ${neededOnShift(launchHours())} человек в смене — свой штат столько не держит. Пики отдаём подрядчику или гибким сменам.</p></div>
    </div>
    <p class="risk">Риск: поток растёт на ${growth} в месяц, расчёт по августу устареет примерно через квартал — пересчитывать штат ежемесячно. Стоимость аутсорса в данных не дана, поэтому сравнение по деньгам здесь не делается.</p>`;
}

/* ---------- модальное окно ---------- */
function openReco() {
  const dlg = $<HTMLDialogElement>('#reco');
  dlg.innerHTML = `<div class="modal">
    <button class="modal__x" type="button" aria-label="Закрыть" data-close>×</button>
    <h2 id="reco-title">Рекомендация</h2>
    <p><b>Переходить на собственный отдел — да, поэтапно, с подрядчиком на пики.</b></p>
    <ul>
      <li>Людей у подрядчика хватает (${nf(CONTRACTOR.avgOnShift, 1)} в смене при потребности ${AUG_ON_SHIFT}), но медиана первого ответа — ${SPEED.medianFirstTouch}, а за 15 минут отвечают ${SPEED.within15min} %.</li>
      <li>${Math.round(TIMING.eveningShare * 100)} % потока приходит вечером; горячая заявка оплачивает в ${PAID_RATIO} раз чаще тёплого контакта — это деньги, которые теряются на утреннем ответе.</li>
      <li>Свой штат: ${AUG_STAFF.base52} человек при графике 5/2, ${AUG_STAFF.withReserve} с запасом, смены сдвинуты на вечер.</li>
      <li>Пики запусков (≈ ${neededOnShift(launchHours())} человек в смене на 2 дня) оставляем подрядчику.</li>
    </ul>
    <div class="modal__row">
      <a class="btn btn--primary" href="#plan" data-close>К плану перехода</a>
      <button class="btn btn--ghost" type="button" data-close>Закрыть</button>
    </div></div>`;
  if (typeof dlg.showModal === 'function') dlg.showModal();
  else dlg.setAttribute('open', '');
}

/* ---------- события ---------- */
function setPeriod(id: PeriodId) {
  state.period = id;
  renderPeriodSwitch();
  renderDynamics();
  renderStaff();
}

document.addEventListener('click', (e) => {
  const t = (e.target as HTMLElement).closest<HTMLElement>('[data-period],[data-funnel],[data-scenario],[data-close],#show-reco');
  if (!t) return;
  if (t.dataset.period) setPeriod(t.dataset.period as PeriodId);
  else if (t.dataset.funnel) {
    state.funnel = t.dataset.funnel as FunnelId;
    renderFunnel();
  } else if (t.dataset.scenario) {
    state.scenario = t.dataset.scenario as Scenario;
    renderStaff();
  } else if (t.hasAttribute('data-close')) {
    const dlg = $<HTMLDialogElement>('#reco');
    dlg.close?.();
    dlg.removeAttribute('open');
  } else if (t.id === 'show-reco') openReco();
});

document.addEventListener('input', (e) => {
  const el = e.target as HTMLInputElement;
  if (el.id !== 'onshift') return;
  state.onShift = Number(el.value);
  updateLive();
});

$('#reco').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) ($('#reco') as HTMLDialogElement).close();
});

/* ---------- старт ---------- */
document.querySelector('#dynamics h2')!.textContent = `Поток растёт на ${GROWTH_JUN_JUL}–${GROWTH_JUL_AUG} % каждый месяц`;
renderPeriodSwitch();
renderHero();
renderDynamics();
renderTiming();
renderFunnel();
renderStaff();
renderPlan();
