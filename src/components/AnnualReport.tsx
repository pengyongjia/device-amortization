import { useMemo, useState } from 'react';
import type { Device } from '../types';
import { fmtMoney } from '../utils/format';
import { availableYears, buildYearReport, type DeviceRankItem } from '../utils/report';
import { Icon } from './Icon';

interface AnnualReportProps {
  devices: Device[];
  today: Date;
}

const MONTHS = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月'];

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="min-w-0">
      <div className="text-[11px] text-ink-4">{label}</div>
      <div className="mt-1 truncate text-[16px] font-semibold tabular-nums tracking-[-0.01em] text-ink">
        {value}
      </div>
      {sub && <div className="mt-0.5 text-[10.5px] text-ink-4">{sub}</div>}
    </div>
  );
}

function RankList({
  title,
  items,
  tone,
}: {
  title: string;
  items: DeviceRankItem[];
  tone: 'high' | 'low';
}) {
  return (
    <div className="rounded-lg border border-line bg-white px-3.5 py-3">
      <div className="mb-2 text-[11.5px] font-medium text-ink-3">{title}</div>
      {items.length === 0 ? (
        <div className="py-2 text-[11.5px] text-ink-4">暂无数据</div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {items.map((it, i) => (
            <div key={it.id} className="flex items-center justify-between gap-2 text-[12px]">
              <span className="flex min-w-0 items-center gap-1.5">
                <span className="w-3 shrink-0 text-[10.5px] tabular-nums text-ink-4">{i + 1}</span>
                <span className="truncate text-ink-2">{it.name}</span>
              </span>
              <span
                className={`shrink-0 tabular-nums font-medium ${
                  tone === 'high' ? 'text-ink' : 'text-ink-3'
                }`}
              >
                {fmtMoney(it.daily)}/天
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function AnnualReport({ devices, today }: AnnualReportProps) {
  const years = useMemo(() => availableYears(devices, today), [devices, today]);
  const [year, setYear] = useState(() => years[0] ?? today.getFullYear());

  const report = useMemo(() => buildYearReport(devices, year, today), [devices, year, today]);

  const yearIndex = years.indexOf(year);
  const canPrev = yearIndex < years.length - 1;
  const canNext = yearIndex > 0;

  const maxCat = Math.max(...report.byCategory.map((c) => c.spent), 0);

  if (devices.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line bg-white px-6 py-16 text-center">
        <Icon name="award" size={26} className="text-ink-4" />
        <p className="text-[14px] font-medium text-ink-2">还没有数据可以生成报告</p>
        <p className="text-[12px] text-ink-4">先在「设备列表」里添加几台设备吧</p>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      {/* 年份切换 + 主数字 */}
      <div className="rounded-xl border border-line bg-ink px-5 py-5 text-white">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!canPrev}
              onClick={() => canPrev && setYear(years[yearIndex + 1])}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="上一年"
            >
              <span className="text-[18px] leading-none">‹</span>
            </button>
            <span className="text-[15px] font-semibold tabular-nums">{report.year} 年度</span>
            <button
              type="button"
              disabled={!canNext}
              onClick={() => canNext && setYear(years[yearIndex - 1])}
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-md text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="下一年"
            >
              <span className="text-[18px] leading-none">›</span>
            </button>
          </div>
          <span className="text-[11px] text-white/50">设备投入年报</span>
        </div>

        <div className="mt-4">
          <div className="text-[11.5px] text-white/55">这一年新增设备投入</div>
          <div className="mt-1.5 text-[38px] font-semibold leading-none tracking-[-0.02em] tabular-nums">
            {fmtMoney(report.addedSpent)}
          </div>
          <div className="mt-2 text-[11.5px] text-white/55">
            共 {report.addedCount} 台 · 平均 {fmtMoney(report.addedCount ? report.addedSpent / report.addedCount : 0)}/台
          </div>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-x-8 gap-y-3 sm:grid-cols-4">
          <div>
            <div className="text-[10.5px] text-white/45">新增台数</div>
            <div className="mt-0.5 text-[15px] font-medium tabular-nums">{report.addedCount} 台</div>
          </div>
          <div>
            <div className="text-[10.5px] text-white/45">卖出回款</div>
            <div className="mt-0.5 text-[15px] font-medium tabular-nums">{fmtMoney(report.recovered)}</div>
          </div>
          <div>
            <div className="text-[10.5px] text-white/45">累计投入</div>
            <div className="mt-0.5 text-[15px] font-medium tabular-nums">{fmtMoney(report.totalSpent)}</div>
          </div>
          <div>
            <div className="text-[10.5px] text-white/45">净投入</div>
            <div className="mt-0.5 text-[15px] font-medium tabular-nums">{fmtMoney(report.netInvested)}</div>
          </div>
        </div>
      </div>

      {/* 月度投入 */}
      <div className="rounded-xl border border-line bg-white px-4 py-4 sm:px-5">
        <div className="mb-3 flex items-center justify-between">
          <h3 className="text-[13px] font-semibold text-ink">每月投入</h3>
          <span className="text-[10.5px] text-ink-4">按购买月份统计</span>
        </div>
        <div className="flex h-28 items-end gap-1">
          {report.monthlySpend.map((v, i) => {
            const h = report.maxMonthly > 0 ? (v / report.maxMonthly) * 100 : 0;
            return (
              <div key={i} className="flex min-w-0 flex-1 flex-col items-center gap-1">
                <div className="flex h-20 w-full items-end">
                  <div
                    className="w-full rounded-t bg-ink transition-[height] duration-500"
                    style={{ height: `${Math.max(v > 0 ? 4 : 0, h)}%` }}
                    title={`${MONTHS[i]} ${fmtMoney(v)}`}
                  />
                </div>
                <span className="text-[9px] text-ink-4">{i + 1}</span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 品类分布 */}
      {report.byCategory.length > 0 && (
        <div className="rounded-xl border border-line bg-white px-4 py-4 sm:px-5">
          <h3 className="mb-3 text-[13px] font-semibold text-ink">钱花在哪类设备上</h3>
          <div className="flex flex-col gap-2.5">
            {report.byCategory.map((c) => (
              <div key={c.id}>
                <div className="mb-1 flex items-center justify-between text-[11.5px]">
                  <span className="text-ink-2">
                    {c.name} <span className="text-ink-4">· {c.count} 台</span>
                  </span>
                  <span className="tabular-nums text-ink-3">{fmtMoney(c.spent)}</span>
                </div>
                <div className="h-1.5 overflow-hidden rounded-full bg-line-2">
                  <div
                    className="h-full rounded-full bg-ink transition-[width] duration-500"
                    style={{ width: `${maxCat > 0 ? (c.spent / maxCat) * 100 : 0}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 日均成本排行 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <RankList title="日均成本最高（最烧钱）" items={report.topDaily} tone="high" />
        <RankList title="日均成本最低（最划算）" items={report.lowDaily} tone="low" />
      </div>

      {/* 累计概览 */}
      <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-white px-4 py-3.5 sm:gap-4 sm:px-5">
        <Stat label="累计设备" value={`${report.totalDevices} 台`} />
        <Stat label="累计投入" value={fmtMoney(report.totalSpent)} />
        <Stat label="累计回血" value={fmtMoney(report.totalRecovered)} />
      </div>

      <p className="text-center text-[11px] text-ink-4">
        报告基于本地数据生成 · 年度口径为自然年（1 月 1 日 – 12 月 31 日）
      </p>
    </div>
  );
}
