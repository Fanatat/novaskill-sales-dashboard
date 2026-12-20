import { describe, expect, it } from 'vitest';
import {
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
} from '../src/calc';
import { FUNNELS, PERIODS } from '../src/data';

const aug = PERIODS[2];

describe('потребность в людях (август, 48 ч работы в день)', () => {
  it('48 часов при августовском потоке', () => {
    expect(workHours(aug.contacts)).toBeCloseTo(48, 6);
  });
  it('в смене нужно 7 менеджеров (48 / 7 = 6,86 → 7)', () => {
    expect(neededOnShift(48)).toBe(7);
  });
  it('июнь — 4 в смене, июль — 5 в смене', () => {
    expect(neededOnShift(workHours(92))).toBe(4);
    expect(neededOnShift(workHours(127))).toBe(5);
  });
});

describe('штат', () => {
  it('7 в смене → 9 минимум (6 смен), 10 базовый (5/2), 12 с запасом', () => {
    const s = staffing(7);
    expect(s.shiftsPerWeek).toBe(49);
    expect(s.minimum).toBe(9);
    expect(s.base52).toBe(10);
    expect(s.withReserve).toBe(12);
  });
  it('штат растёт вместе с числом людей в смене', () => {
    expect(staffing(8).base52).toBeGreaterThan(staffing(7).base52);
    expect(staffing(4).base52).toBe(6);
  });
});

describe('статус нагрузки', () => {
  it('граница дефицита — больше 7 часов на человека', () => {
    expect(statusOf(7.01)).toBe('deficit');
    expect(statusOf(7)).toBe('balance');
    expect(statusOf(6)).toBe('balance');
    expect(statusOf(5.99)).toBe('reserve');
  });
  it('при 6 в смене — дефицит, при 7 — баланс, при 9 — резерв (август)', () => {
    expect(statusOf(loadPerManager(48, 6))).toBe('deficit');
    expect(statusOf(loadPerManager(48, 7))).toBe('balance');
    expect(statusOf(loadPerManager(48, 8))).toBe('balance');
    expect(statusOf(loadPerManager(48, 9))).toBe('reserve');
  });
  it('подрядчик с 9,2 в смене имеет запас в августе', () => {
    expect(statusOf(loadPerManager(48, 9.2))).toBe('reserve');
  });
});

describe('вспомогательные величины', () => {
  it('9,8 контакта на одну горячую заявку в августе (как в задании)', () => {
    expect(contactsPerHot(aug.contacts, aug.hot).toFixed(1)).toBe('9.8');
  });
  it('день запуска: 114,5 часа, это 17 человек в смене', () => {
    expect(launchHours()).toBeCloseTo(114.55, 1);
    expect(neededOnShift(launchHours())).toBe(17);
  });
  it('вечером нужно около 8 человек одновременно', () => {
    expect(eveningConcurrent(48)).toBeCloseTo(7.68, 2);
  });
  it('рост потока: июнь→июль +38 %, июль→август +39 %', () => {
    expect(growthPercent(92, 127)).toBe(38);
    expect(growthPercent(127, 176)).toBe(39);
  });
  it('горячие доходят до оплаты в 6 раз чаще тёплых', () => {
    const hot = FUNNELS.hot.stages[2].value;
    const warm = FUNNELS.warm.stages[2].value;
    expect(Math.round(paidRatio(hot, warm))).toBe(6);
  });
});
