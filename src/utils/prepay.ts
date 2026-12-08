import type {
  LoanRecord,
  LoanSchedule,
  RepayInstallment,
  RepayMethod,
} from '../types';
import { parseDate, toDateStr } from './date';
import { INTERVAL_MONTHS, installmentDate, toMonthlyRate } from './loanSchedule';

const round2 = (n: number) => Math.round(n * 100) / 100;

/** 期利率：与 loanSchedule 保持同一套换算（月利率 × 每期月数；双周付按 14 天折算） */
function periodRate(monthlyRate: number, interval: LoanRecord['interval']): number {
  const months = INTERVAL_MONTHS[interval];
  return monthlyRate * months;
}

function annuityPayment(P: number, r: number, n: number): number {
  if (P <= 0 || n <= 0) return 0;
  if (r === 0) return P / n;
  const f = Math.pow(1 + r, n);
  return (P * r * f) / (f - 1);
}

/** 生成一份还款计划（规则与 calcLoanSchedule 一致，不含"是否到期"判定） */
function buildPlan(opts: {
  principal: number;
  periods: number;
  r: number;
  method: RepayMethod;
  fixedTotalInterest: number | null;
  first: Date;
  interval: LoanRecord['interval'];
  indexOffset?: number;
}): { installments: RepayInstallment[]; totalInterest: number } {
  const { principal, periods, r, method, fixedTotalInterest, first, interval, indexOffset = 0 } = opts;
  const installments: RepayInstallment[] = [];
  let balance = principal;
  let totalInterest = 0;
  const fixedPer = fixedTotalInterest !== null ? fixedTotalInterest / periods : 0;
  const annuity = annuityPayment(principal, r, periods);

  for (let i = 0; i < periods; i++) {
    let interest = 0;
    let principalPart = 0;

    if (method === 'equal_installment') {
      interest = fixedTotalInterest !== null ? fixedPer : balance * r;
      principalPart = annuity - interest;
      if (i === periods - 1) principalPart = balance;
    } else if (method === 'equal_principal') {
      principalPart = principal / periods;
      interest = fixedTotalInterest !== null ? fixedPer : balance * r;
      if (i === periods - 1) principalPart = balance;
    } else if (method === 'interest_first') {
      interest = fixedTotalInterest !== null ? fixedPer : balance * r;
      principalPart = i === periods - 1 ? balance : 0;
    } else {
      // bullet：一次性还本付息
      if (i === periods - 1) {
        principalPart = balance;
        interest =
          fixedTotalInterest !== null ? fixedTotalInterest : principal * r * periods;
      }
    }

    if (Math.abs(interest) < 1e-9) interest = 0;
    if (Math.abs(principalPart) < 1e-9) principalPart = 0;
    const payment = Math.max(0, principalPart + interest);
    balance = Math.max(0, balance - principalPart);
    totalInterest += interest;

    installments.push({
      index: indexOffset + i + 1,
      date: toDateStr(installmentDate(first, i, interval)),
      payment: round2(payment),
      principal: round2(principalPart),
      interest: round2(interest),
      balance: round2(balance),
      due: false,
    });
  }

  return { installments, totalInterest };
}

export type PrepayStrategy = 'shorten' | 'reduce';

export interface PrepayPlan {
  strategy: PrepayStrategy;
  /** 提前还款金额 */
  amount: number;
  /** 还款后的剩余本金 */
  principalAfter: number;
  /** 还款后的期数 */
  periods: number;
  /** 比原方案少还多少期 */
  periodsSaved: number;
  /** 新的首期应还 */
  firstPayment: number;
  /** 新的末期应还 */
  lastPayment: number;
  /** 新的平均月供（每期金额平均，便于与"减少月供"对比） */
  monthlyPayment: number;
  /** 新的剩余利息 */
  totalInterest: number;
  /** 相比原方案节省的利息 */
  interestSaved: number;
  /** 新的还款计划 */
  installments: RepayInstallment[];
}

export interface PrepayBaseline {
  principal: number;
  periods: number;
  firstPayment: number;
  lastPayment: number;
  totalInterest: number;
}

export interface PrepayResult {
  ok: boolean;
  reason?: string;
  /** 固定总利息口径下的结果为近似值 */
  approximate: boolean;
  baseline: PrepayBaseline;
  shorten: PrepayPlan | null;
  reduce: PrepayPlan | null;
}

/**
 * 提前还款模拟：
 * - shorten（缩短年限）：尽量维持原月供水平，期数减少
 * - reduce（减少月供）：期数不变，每期金额下降
 */
export function simulatePrepayment(
  loan: LoanRecord,
  schedule: LoanSchedule,
  amount: number,
): PrepayResult {
  const principal = schedule.remainingPrincipal;
  const periods = Math.max(0, schedule.totalPeriods - schedule.totalPaidPeriods);
  const baselineInterest = Math.max(0, schedule.totalInterest - schedule.paidInterest);
  const approximate = loan.rateUnit === 'total';

  const baseline: PrepayBaseline = {
    principal: round2(principal),
    periods,
    firstPayment: schedule.periodPayment,
    lastPayment: schedule.lastPayment,
    totalInterest: round2(baselineInterest),
  };

  const fail = (reason: string): PrepayResult => ({
    ok: false,
    reason,
    approximate,
    baseline,
    shorten: null,
    reduce: null,
  });

  if (!Number.isFinite(amount) || amount <= 0) return fail('请输入提前还款金额');
  if (amount >= principal) return fail('提前还款金额需小于剩余本金');
  if (periods <= 0) return fail('该贷款已无剩余期数');

  const firstDateStr = schedule.installments[0]?.date;
  if (!firstDateStr) return fail('缺少还款计划');

  const after = principal - amount;
  const first = parseDate(firstDateStr);
  const indexOffset = schedule.totalPaidPeriods;
  const r = periodRate(toMonthlyRate(loan.rateUnit, loan.rateValue), loan.interval);
  const fixedTotalInterest =
    loan.rateUnit === 'total' ? Math.max(0, Number(loan.rateValue) || 0) : null;

  const makePlan = (
    strategy: PrepayStrategy,
    newPeriods: number,
    plan: { installments: RepayInstallment[]; totalInterest: number },
  ): PrepayPlan => {
    const payments = plan.installments.map((it) => it.payment);
    const total = payments.reduce((a, b) => a + b, 0);
    return {
      strategy,
      amount: round2(amount),
      principalAfter: round2(after),
      periods: newPeriods,
      periodsSaved: Math.max(0, periods - newPeriods),
      firstPayment: round2(payments[0] ?? 0),
      lastPayment: round2(payments[payments.length - 1] ?? 0),
      monthlyPayment: round2(total / Math.max(1, payments.length)),
      totalInterest: round2(plan.totalInterest),
      interestSaved: round2(Math.max(0, baselineInterest - plan.totalInterest)),
      installments: plan.installments,
    };
  };

  // 方案 A：缩短年限
  let newPeriods = periods;
  if (loan.method === 'equal_principal') {
    // 每期本金保持不变 → 期数按新本金重新切分
    const perPrincipal = principal / periods;
    newPeriods = perPrincipal > 0 ? Math.ceil(after / perPrincipal) : periods;
  } else if (loan.method === 'equal_installment') {
    // 月供不变，解期数：n = ln(M / (M − P′·r)) / ln(1+r)
    const M = schedule.periodPayment;
    if (r > 0 && M > after * r) {
      newPeriods = Math.ceil(Math.log(M / (M - after * r)) / Math.log(1 + r));
    } else if (r === 0 && M > 0) {
      newPeriods = Math.ceil(after / M);
    }
  }
  // 先息后本 / 到期一次：期数由约定决定，缩期意义不大
  newPeriods = Math.max(1, Math.min(periods, newPeriods));

  const shorten = makePlan(
    'shorten',
    newPeriods,
    buildPlan({
      principal: after,
      periods: newPeriods,
      r,
      method: loan.method,
      fixedTotalInterest:
        fixedTotalInterest !== null ? fixedTotalInterest * (newPeriods / periods) : null,
      first,
      interval: loan.interval,
      indexOffset,
    }),
  );

  // 方案 B：减少月供（期数不变）
  const reduce = makePlan(
    'reduce',
    periods,
    buildPlan({
      principal: after,
      periods,
      r,
      method: loan.method,
      fixedTotalInterest:
        fixedTotalInterest !== null ? fixedTotalInterest * (after / principal) : null,
      first,
      interval: loan.interval,
      indexOffset,
    }),
  );

  return { ok: true, approximate, baseline, shorten, reduce };
}

export const PREPAY_STRATEGY_LABEL: Record<PrepayStrategy, string> = {
  shorten: '缩短年限',
  reduce: '减少月供',
};
