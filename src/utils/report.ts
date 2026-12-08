import { CATEGORIES } from '../constants';
import type { CategoryId, Device } from '../types';
import { calcDevice } from './calc';
import { parseDate, todayStart } from './date';

const round2 = (n: number) => Math.round(n * 100) / 100;

export interface CategorySlice {
  id: CategoryId;
  name: string;
  count: number;
  spent: number;
}

export interface DeviceRankItem {
  id: string;
  name: string;
  price: number;
  daily: number;
  days: number;
}

export interface YearReport {
  year: number;
  /** 当年新增台数 */
  addedCount: number;
  /** 当年新增投入 */
  addedSpent: number;
  /** 当年卖出/退役台数 */
  soldCount: number;
  /** 当年卖出回款 */
  recovered: number;
  /** 累计设备数（全部） */
  totalDevices: number;
  /** 累计投入（全部） */
  totalSpent: number;
  /** 累计卖出回款（全部） */
  totalRecovered: number;
  /** 净投入 = 累计投入 − 累计回款 */
  netInvested: number;
  /** 品类分布（按当年新增投入排序） */
  byCategory: CategorySlice[];
  /** 日均成本最高（全部在用/闲置设备） */
  topDaily: DeviceRankItem[];
  /** 日均成本最低 */
  lowDaily: DeviceRankItem[];
  /** 月度投入（1~12 月，含 0） */
  monthlySpend: number[];
  /** 月度投入最大值（用于画柱状图） */
  maxMonthly: number;
  /** 当年有数据可展示 */
  hasData: boolean;
}

/** 数据里出现过的年份（降序），用于年份切换 */
export function availableYears(devices: Device[], today: Date = todayStart()): number[] {
  const years = new Set<number>();
  devices.forEach((d) => {
    const y = parseDate(d.purchaseDate).getFullYear();
    if (Number.isFinite(y)) years.add(y);
  });
  years.add(today.getFullYear());
  return [...years].sort((a, b) => b - a);
}

export function buildYearReport(
  devices: Device[],
  year: number,
  today: Date = todayStart(),
): YearReport {
  const inYear = (dateStr: string) => parseDate(dateStr).getFullYear() === year;

  const added = devices.filter((d) => inYear(d.purchaseDate));
  const addedSpent = added.reduce((s, d) => s + (Number(d.price) || 0), 0);

  const soldInYear = devices.filter(
    (d) => d.status === 'sold' && d.endDate && inYear(d.endDate),
  );
  const recovered = soldInYear.reduce((s, d) => s + (Number(d.soldPrice) || 0), 0);

  const totalSpent = devices.reduce((s, d) => s + (Number(d.price) || 0), 0);
  const totalRecovered = devices
    .filter((d) => d.status === 'sold')
    .reduce((s, d) => s + (Number(d.soldPrice) || 0), 0);

  // 品类分布（当年新增）
  const catMap = new Map<CategoryId, CategorySlice>();
  added.forEach((d) => {
    const meta = CATEGORIES.find((c) => c.id === d.category);
    const cur = catMap.get(d.category) ?? {
      id: d.category,
      name: meta?.name ?? '其他',
      count: 0,
      spent: 0,
    };
    cur.count += 1;
    cur.spent += Number(d.price) || 0;
    catMap.set(d.category, cur);
  });
  const byCategory = [...catMap.values()].sort((a, b) => b.spent - a.spent);

  // 日均成本排行（排除已卖出，避免"卖掉了还排第一"）
  const active = devices.filter((d) => d.status !== 'sold');
  const ranked: DeviceRankItem[] = active
    .map((d) => {
      const c = calcDevice(d, today);
      return {
        id: d.id,
        name: d.name,
        price: Number(d.price) || 0,
        daily: c.dailyCost,
        days: c.usedDays,
      };
    })
    .filter((x) => x.daily > 0)
    .sort((a, b) => b.daily - a.daily);

  const topDaily = ranked.slice(0, 3);
  const lowDaily = [...ranked].reverse().slice(0, 3);

  // 月度投入（当年新增设备的购买金额）
  const monthlySpend = Array.from({ length: 12 }, () => 0);
  added.forEach((d) => {
    const m = parseDate(d.purchaseDate).getMonth();
    monthlySpend[m] += Number(d.price) || 0;
  });
  const maxMonthly = Math.max(...monthlySpend, 0);

  return {
    year,
    addedCount: added.length,
    addedSpent: round2(addedSpent),
    soldCount: soldInYear.length,
    recovered: round2(recovered),
    totalDevices: devices.length,
    totalSpent: round2(totalSpent),
    totalRecovered: round2(totalRecovered),
    netInvested: round2(totalSpent - totalRecovered),
    byCategory: byCategory.map((c) => ({ ...c, spent: round2(c.spent) })),
    topDaily: topDaily.map((x) => ({ ...x, daily: round2(x.daily) })),
    lowDaily: lowDaily.map((x) => ({ ...x, daily: round2(x.daily) })),
    monthlySpend: monthlySpend.map(round2),
    maxMonthly: round2(maxMonthly),
    hasData: added.length > 0 || devices.length > 0,
  };
}
