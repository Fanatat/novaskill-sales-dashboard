// Все цифры — из тестового задания (условные данные NovaSkill, июнь–август 2026).
// Ничего не добавлено со стороны; расчётные величины живут в calc.ts.

export type PeriodId = 'jun' | 'jul' | 'aug';
export type FunnelId = 'warm' | 'hot';

export interface Period {
  id: PeriodId;
  label: string;
  /** новые тёплые контакты в день */
  contacts: number;
  /** горячие заявки в день */
  hot: number;
}

export const PERIODS: Period[] = [
  { id: 'jun', label: 'Июнь', contacts: 92, hot: 9 },
  { id: 'jul', label: 'Июль', contacts: 127, hot: 14 },
  { id: 'aug', label: 'Август', contacts: 176, hot: 18 },
];

/** День живого запуска (вебинара) */
export const LAUNCH = {
  avgContacts: 420,
  peakContacts: 690,
  peakHot: 86,
  durationDays: 2,
};

export const TIMING = {
  eveningShare: 0.64, // доля контактов с 18:30 до 22:30
  eveningFrom: 18.5,
  eveningTo: 22.5,
  daysPerWeek: 7,
};

export const SPEED = {
  medianFirstTouch: '8 ч 40 мин',
  within15min: 6, // % получают ответ за 15 минут
  within3h: 34, // % получают ответ за 3 рабочих часа
  botOnly: 65, // % входящих сообщений, где сначала отвечает только автоматика
};

export const CONTRACTOR = {
  staff: 12,
  avgOnShift: 9.2,
  callsPerManager: 96,
  messagesPerManager: 118,
  phoneMinutes: 128,
  activityHours: 6.2,
};

export interface FunnelStage {
  name: string;
  value: number; // из 100
}

export const FUNNELS: Record<FunnelId, { title: string; base: string; stages: FunnelStage[] }> = {
  warm: {
    title: 'Тёплые контакты',
    base: 'Из 100 тёплых контактов',
    stages: [
      { name: 'Начали диалог', value: 64 },
      { name: 'Оформили заказ или внесли деньги', value: 18 },
      { name: 'Полностью оплатили за 14 дней', value: 7 },
    ],
  },
  hot: {
    title: 'Горячие заявки',
    base: 'Из 100 горячих заявок',
    stages: [
      { name: 'Начали диалог', value: 82 },
      { name: 'Оформили заказ или внесли деньги', value: 61 },
      { name: 'Полностью оплатили за 14 дней', value: 43 },
    ],
  },
};

/** Допущения расчёта штата (из задания) + одно допущение автора, помеченное ниже */
export const ASSUMPTIONS = {
  /** полезной работы в день при текущем (августовском) потоке, часов */
  hoursPerDayAtAugust: 48,
  /** полезных часов на менеджера за смену */
  usefulHoursPerShift: 7,
  /** смен в неделю у сотрудника при работе отдела без выходных */
  shiftsPerWeekNonStop: 6,
  /** смен в неделю при графике 5/2 */
  shiftsPerWeek52: 5,
  /** допущение автора, в задании его нет: запас на отпуска, болезни и пики */
  reserveShare: 0.2,
  /** границы статуса нагрузки (полезных часов на человека за смену) */
  balanceFrom: 6,
};
