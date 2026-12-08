import { useEffect, useMemo, useState } from 'react';
import type { LoanRecord, LoanSchedule } from '../types';
import { fmtMoney } from '../utils/format';
import { simulatePrepayment, type PrepayPlan } from '../utils/prepay';
import { Icon } from './Icon';
import { Button } from './ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from './ui/dialog';
import { Input } from './ui/input';
import { Label } from './ui/label';

interface PrepayModalProps {
  open: boolean;
  loan: LoanRecord | null;
  schedule: LoanSchedule | null;
  onClose: () => void;
}

const QUICK_AMOUNTS = [10000, 50000, 100000, 200000];

/** 单个方案的结果卡片 */
function PlanCard({
  plan,
  baselineMonthly,
  accent,
}: {
  plan: PrepayPlan;
  baselineMonthly: number;
  accent?: boolean;
}) {
  const isShorten = plan.strategy === 'shorten';
  return (
    <div
      className={`rounded-lg border px-3.5 py-3 ${
        accent ? 'border-ink bg-ink/[0.03]' : 'border-line bg-muted/50'
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-[13px] font-semibold text-ink">
          {isShorten ? '缩短年限' : '减少月供'}
        </span>
        <span className="text-[11px] text-ink-4">
          {isShorten ? '月供基本不变，期数减少' : '期数不变，每期少还'}
        </span>
      </div>

      <div className="mt-2.5 grid grid-cols-3 gap-2 text-center tabular-nums">
        <div>
          <div className="text-[10.5px] text-ink-4">{isShorten ? '首期应还' : '每期应还'}</div>
          <div className="mt-0.5 text-[14px] font-semibold text-ink">
            {fmtMoney(plan.firstPayment)}
          </div>
        </div>
        <div>
          <div className="text-[10.5px] text-ink-4">剩余期数</div>
          <div className="mt-0.5 text-[14px] font-semibold text-ink-2">
            {plan.periods} 期
          </div>
        </div>
        <div>
          <div className="text-[10.5px] text-ink-4">剩余利息</div>
          <div className="mt-0.5 text-[14px] font-semibold text-ink-2">
            {fmtMoney(plan.totalInterest)}
          </div>
        </div>
      </div>

      <div className="mt-2.5 flex items-center justify-between rounded-md bg-white px-2.5 py-1.5">
        <span className="text-[11px] text-ink-3">
          {isShorten
            ? `少还 ${plan.periodsSaved} 期`
            : `每期少还 ${fmtMoney(Math.max(0, baselineMonthly - plan.firstPayment))}`}
        </span>
        <span className="text-[12.5px] font-semibold tabular-nums text-green">
          省利息 {fmtMoney(plan.interestSaved)}
        </span>
      </div>
    </div>
  );
}

export function PrepayModal({ open, loan, schedule, onClose }: PrepayModalProps) {
  const [amount, setAmount] = useState(0);

  // 打开时按剩余本金的 20% 给个默认起点（向上取整到万）
  useEffect(() => {
    if (!open || !schedule) return;
    const suggested = Math.min(
      schedule.remainingPrincipal - 1,
      Math.max(10000, Math.round((schedule.remainingPrincipal * 0.2) / 10000) * 10000),
    );
    setAmount(Math.max(0, suggested));
  }, [open, schedule]);

  const result = useMemo(() => {
    if (!loan || !schedule) return null;
    return simulatePrepayment(loan, schedule, amount);
  }, [loan, schedule, amount]);

  const baseline = result?.baseline;
  const maxAmount = schedule ? Math.max(0, Math.floor(schedule.remainingPrincipal - 1)) : 0;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-h-[88vh] overflow-y-auto sm:max-w-[560px]">
        <DialogHeader>
          <DialogTitle>提前还款模拟</DialogTitle>
          <DialogDescription>
            {loan?.name ? `「${loan.name}」` : ''}
            当前剩余本金 {fmtMoney(schedule?.remainingPrincipal ?? 0)} · 剩余{' '}
            {baseline?.periods ?? 0} 期
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="prepay-amount">提前还款金额 (¥)</Label>
            <Input
              id="prepay-amount"
              type="number"
              min={0}
              step={1000}
              value={amount || ''}
              onChange={(e) => setAmount(Math.max(0, Number(e.target.value) || 0))}
              placeholder="如：100000"
            />
            <div className="flex flex-wrap gap-1.5 pt-1">
              {QUICK_AMOUNTS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setAmount(Math.min(v, maxAmount))}
                  className="cursor-pointer rounded-md border border-line bg-white px-2.5 py-1 text-[11.5px] text-ink-3 transition-colors hover:border-line-hover hover:text-ink"
                >
                  {v >= 10000 ? `${v / 10000}万` : v}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setAmount(Math.round(maxAmount / 2))}
                className="cursor-pointer rounded-md border border-line bg-white px-2.5 py-1 text-[11.5px] text-ink-3 transition-colors hover:border-line-hover hover:text-ink"
              >
                一半
              </button>
            </div>
            {result && !result.ok && (
              <p className="text-[11px] text-red">{result.reason}</p>
            )}
          </div>

          {result?.ok && baseline && (
            <>
              {/* 原方案基线 */}
              <div className="rounded-lg border border-line px-3.5 py-2.5">
                <div className="flex items-center justify-between text-[11.5px]">
                  <span className="text-ink-3">不提前还款（当前方案）</span>
                  <span className="tabular-nums text-ink-2">
                    {baseline.periods} 期 · 剩余利息 {fmtMoney(baseline.totalInterest)}
                  </span>
                </div>
              </div>

              {result.shorten && (
                <PlanCard
                  plan={result.shorten}
                  baselineMonthly={baseline.firstPayment}
                  accent
                />
              )}
              {result.reduce && (
                <PlanCard plan={result.reduce} baselineMonthly={baseline.firstPayment} />
              )}

              <p className="flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-4">
                <Icon name="alert" size={13} className="mt-px shrink-0" />
                测算基于当前利率与还款计划，未计入银行违约金、手续费与利率调整；实际金额以银行核算为准。
                {result.approximate && ' 该笔为「固定总利息」口径，结果为按比例估算。'}
              </p>
            </>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            关闭
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
