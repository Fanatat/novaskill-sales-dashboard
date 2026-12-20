import { ASSUMPTIONS, LAUNCH, PERIODS, TIMING } from './data';

export type LoadStatus = 'deficit' | 'balance' | 'reserve';

const AUGUST = PERIODS.find((p) => p.id === 'aug')!;
const EPS = 1e-9;

/** Полезной работы в день, часов. Потребность растёт пропорционально потоку контактов (допущение: 48 ч при августовских 176). */
export function workHours(contactsPerDay: number): number {
  return (ASSUMPTIONS.hoursPerDayAtAugust * contactsPerDay) / AUGUST.contacts;
}

/** Сколько менеджеров нужно в смене (дробное). */
export function neededOnShiftExact(hours: number): number {
  return hours / ASSUMPTIONS.usefulHoursPerShift;
}

/** Сколько менеджеров нужно в смене (вверх до целого). */
export function neededOnShift(hours: number): number {
  return Math.ceil(neededOnShiftExact(hours) - EPS);
}

/** Нагрузка на одного человека: полезных часов за смену при N людях в смене. */
export function loadPerManager(hours: number, onShift: number): number {
  return hours / onShift;
}

export function statusOf(load: number): LoadStatus {
  if (load > ASSUMPTIONS.usefulHoursPerShift + EPS) return 'deficit';
  if (load >= ASSUMPTIONS.balanceFrom - EPS) return 'balance';
  return 'reserve';
}

export interface Staffing {
  /** человеко-смен в неделю: людей в смене × дней работы отдела */
  shiftsPerWeek: number;
  /** график 6 смен в неделю, без запаса */
  minimum: number;
  /** график 5/2, без запаса */
  base52: number;
  /** график 5/2 + запас на отпуска, болезни и пики */
  withReserve: number;
}

export function staffing(onShift: number): Staffing {
  const shiftsPerWeek = onShift * TIMING.daysPerWeek;
  const base = shiftsPerWeek / ASSUMPTIONS.shiftsPerWeek52;
  return {
    shiftsPerWeek,
    minimum: Math.ceil(shiftsPerWeek / ASSUMPTIONS.shiftsPerWeekNonStop - EPS),
    base52: Math.ceil(base - EPS),
    withReserve: Math.ceil(base * (1 + ASSUMPTIONS.reserveShare) - EPS),
  };
}

/** Сколько человек должно быть онлайн одновременно в вечернее окно 18:30–22:30. */
export function eveningConcurrent(hours: number): number {
  const windowHours = TIMING.eveningTo - TIMING.eveningFrom;
  return (hours * TIMING.eveningShare) / windowHours;
}

export function launchHours(): number {
  return workHours(LAUNCH.avgContacts);
}

/** Разница в процентах между значениями (для стрелок в KPI). */
export function growthPercent(from: number, to: number): number {
  return Math.round(((to - from) / from) * 100);
}

/** Контактов на одну горячую заявку. */
export function contactsPerHot(contacts: number, hot: number): number {
  return contacts / hot;
}

/** Во сколько раз горячая заявка чаще доходит до полной оплаты (43 против 7). */
export function paidRatio(hotPaid: number, warmPaid: number): number {
  return hotPaid / warmPaid;
}
