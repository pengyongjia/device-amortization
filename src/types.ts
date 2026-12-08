/** 设备分类 ID */
export type CategoryId =
  | 'phone'
  | 'computer'
  | 'tablet'
  | 'wearable'
  | 'audio'
  | 'display'
  | 'peripheral'
  | 'console'
  | 'camera'
  | 'other';

/** 内置 SVG 图标名 */
export type IconName =
  | 'plus'
  | 'download'
  | 'upload'
  | 'edit'
  | 'trash'
  | 'chart'
  | 'search'
  | 'close'
  | 'inbox'
  | 'chevron-down'
  | 'check'
  | 'image'
  | 'calendar'
  | 'file'
  | 'cloud'
  | 'refresh'
  | 'activity'
  | 'wallet'
  | 'trending-down'
  | 'trending-up'
  | 'award'
  | 'share'
  | 'phone'
  | 'laptop'
  | 'tablet'
  | 'watch'
  | 'headphones'
  | 'monitor'
  | 'mouse'
  | 'gamepad'
  | 'camera'
  | 'box'
  | 'mail'
  | 'shield'
  | 'alert';

/** 设备状态：使用中 / 闲置 / 已出售 / 已报废 / 已赠送 */
export type DeviceStatus = 'in_use' | 'idle' | 'sold' | 'retired' | 'gifted';

/** 贷款 / 分期信息 */
export interface LoanInfo {
  /** 首付金额（元） */
  downPayment: number;
  /** 贷款本金（元，不含首付） */
  principal: number;
  /** 分期期数（月） */
  months: number;
  /** 首期还款日 YYYY-MM-DD */
  firstPaymentDate: string;
}

/** 贷款还款的实时计算结果 */
export interface LoanCalc {
  /** 每期月供 */
  monthlyPayment: number;
  /** 分期总期数（回显） */
  months: number;
  /** 已还期数 */
  paidPeriods: number;
  /** 已还金额 */
  paidAmount: number;
  /** 剩余待还金额 */
  remaining: number;
  /** 还款进度 0~1 */
  progress: number;
  /** 下期还款日（已还清时为 null） */
  nextPaymentDate: string | null;
  /** 是否已还清 */
  settled: boolean;
  /** 总支出（首付 + 本金），即含息以外的实际总成本 */
  totalCost: number;
}

/** 保修信息计算结果 */
export interface WarrantyCalc {
  /** 保修到期日 YYYY-MM-DD */
  endDate: string;
  /** 距到期剩余天数（已过保为负数） */
  daysLeft: number;
  /** active=在保 / expiring=30 天内到期 / expired=已过保 */
  status: 'active' | 'expiring' | 'expired';
}

/** 一台设备的完整记录 */
export interface Device {
  id: string;
  name: string;
  category: CategoryId;
  /** 购买价格（元） */
  price: number;
  /** 购买日期 YYYY-MM-DD */
  purchaseDate: string;
  status: DeviceStatus;
  /** 出售 / 报废 / 赠送日期（使用中、闲置时为 null） */
  endDate: string | null;
  /** 出售回血金额（仅已出售时可能有） */
  soldPrice: number | null;
  /** 预计使用年限（年），可选 */
  expectedYears: number | null;
  /** 实物图片（base64 dataURL，已在前端压缩；无图时为 null） */
  image: string | null;
  /** 贷款 / 分期购买信息（现金购买时为 null） */
  loan: LoanInfo | null;
  /** 保修时长（月），可选 */
  warrantyMonths: number | null;
  note: string;
  createdAt: number;
}

/** 单台设备的摊销计算结果（全部实时推导，不落库） */
export interface DeviceCalc {
  /** 已使用天数（含购买当天，随时间自动累加） */
  usedDays: number;
  /** 净花费 = 购买价 - 出售回血 */
  netCost: number;
  /** 日均成本 = 净花费 / 已使用天数 */
  dailyCost: number;
  /** 预计总天数（按年限折算，未设置年限时为 null） */
  plannedDays: number | null;
  /** 回本进度 0~1+（未设置年限时为 null） */
  progress: number | null;
  /** 目标日均成本 = 价格 / 预计总天数 */
  targetDaily: number | null;
  /** 明天的日均成本（用于展示“再降一点”） */
  tomorrowCost: number;
  /** 折合月成本 */
  monthlyCost: number;
  /** 是否已结束生命周期（出售 / 报废 / 赠送） */
  finished: boolean;
  /** 计算基准日期（已结束设备为其结束日） */
  refDate: Date;
  /** 贷款还款实时信息（现金购买时为 null） */
  loan: LoanCalc | null;
  /** 保修状态（未填写保修时长时为 null） */
  warranty: WarrantyCalc | null;
}

/** 设备 + 摊销结果 的组合 */
export interface DeviceWithCalc {
  device: Device;
  calc: DeviceCalc;
}

export interface CategoryMeta {
  id: CategoryId;
  name: string;
  icon: IconName;
}

export interface StatusMeta {
  name: string;
  color: string;
  endLabel: string;
}

export type TabId = 'dashboard' | 'devices' | 'loans' | 'report';

/* ============================ 贷款管理模块 ============================ */

/** 还款方式 */
export type RepayMethod =
  | 'equal_installment' // 等额本息：每期还款额固定
  | 'equal_principal' // 等额本金：每期本金固定，利息递减
  | 'interest_first' // 先息后本：每期只还息，到期还本
  | 'bullet'; // 一次性还本付息：到期一次结清

/** 利率口径（输入方式，内部统一换算成月利率） */
export type RateUnit =
  | 'year' // 年利率 %
  | 'month' // 月利率 %
  | 'day' // 日利率 ‰（万分之几，如 5 表示日息万分之五）
  | 'total'; // 直接指定总利息 / 手续费（元），常见于购物分期

/** 还款间隔（每多少个月还一次） */
export type RepayInterval =
  | 'month' // 月付（1）
  | 'quarter' // 季付（3）
  | 'halfyear' // 半年付（6）
  | 'year' // 年付（12）
  | 'biweek'; // 双周付（按 0.5 个月折算）

/** 贷款录入状态：new = 新贷款（从首期开始）；existing = 存量贷款（已在还，从当前剩余本金起算） */
export type LoanMode = 'new' | 'existing';

/** 一笔贷款 / 分期记录 */
export interface LoanRecord {
  id: string;
  /** 名称，如「房贷」「特斯拉车贷」「花呗分期」 */
  name: string;
  /** 贷款本金（合同金额）。存量模式下填原始合同金额 */
  principal: number;
  /** 新贷款 / 存量贷款 */
  mode: LoanMode;
  /** 存量贷款：已还期数（应用从下一期继续推算） */
  paidPeriods?: number;
  /** 存量贷款：当前剩余本金（可选，填银行 App 的贷款余额；不填则按已还期数推算） */
  remainingPrincipal?: number;
  /** 存量贷款：累计已还利息（可选，填银行 App 的「累计已还利息」；不填则按当前利率估算） */
  paidInterest?: number;
  /** 还款方式 */
  method: RepayMethod;
  /** 利率口径 */
  rateUnit: RateUnit;
  /** 利率数值：随 rateUnit 解释（年%/月%/日‰/总利息元） */
  rateValue: number;
  /** 还款间隔 */
  interval: RepayInterval;
  /** 总期数（存量模式同样填合同总期数） */
  periods: number;
  /** 首期还款日（存量模式填原始首期；应用会据此推进） */
  firstPaymentDate: string;
  /** 备注 */
  note: string;
  createdAt: number;
}

/** 云同步载荷（v2：设备 + 贷款一起同步） */
export interface SyncPayload {
  version: 2;
  devices: Device[];
  loans: LoanRecord[];
}

/** 单期还款明细 */
export interface RepayInstallment {
  /** 第几期（从 1 开始） */
  index: number;
  /** 还款日期 YYYY-MM-DD */
  date: string;
  /** 本期应还总额 */
  payment: number;
  /** 本期本金 */
  principal: number;
  /** 本期利息 */
  interest: number;
  /** 还款后剩余本金 */
  balance: number;
  /** 该期是否已到（截至今天） */
  due: boolean;
}

/** 一笔贷款的实时计算结果 */
export interface LoanSchedule {
  /** 换算后的月利率（小数，如 0.0042） */
  monthlyRate: number;
  /** 下一期应还金额（全部还清后为末期值） */
  periodPayment: number;
  /** 计划内首期应还（存量贷款即当前这一期） */
  firstPayment: number;
  /** 计划内末期应还（等额本金时最小） */
  lastPayment: number;
  /** 全程平均月供 = 本息合计 ÷ 总月数（多笔汇总用，不等于任何单期值） */
  monthlyPayment: number;
  /** 当期折算月供 = 下一期应还 ÷ 每期月数（与卡片「本期应还」同口径，汇总用） */
  currentMonthly: number;
  /** 总利息 */
  totalInterest: number;
  /** 本息合计 */
  totalPayment: number;
  /** 计划内已到期期数 */
  paidPeriods: number;
  /** 含存量已还的总已还期数 */
  totalPaidPeriods: number;
  /** 含存量已还的总期数 */
  totalPeriods: number;
  /** 累计已还本金（含存量贷款的历史部分） */
  totalPaidPrincipal: number;
  /** 累计已还利息（含历史；存量未填时按当前利率估算） */
  totalPaidInterest: number;
  /** 累计已还本息（含历史） */
  totalPaidAmount: number;
  /** 待还本息（剩余本金 + 剩余利息） */
  totalRemainingAmount: number;
  /** 已还利息是否为估算值（存量贷款未填实际已还利息时） */
  paidInterestEstimated: boolean;
  /** 累计已还金额（本息，仅统计计划内到期部分） */
  paidAmount: number;
  /** 累计已还利息 */
  paidInterest: number;
  /** 剩余本金 */
  remainingPrincipal: number;
  /** 剩余待还（本息） */
  remainingAmount: number;
  /** 还款进度 0~1（按总期数计） */
  progress: number;
  /** 下期还款日（已结清为 null） */
  nextPaymentDate: string | null;
  /** 是否已结清 */
  settled: boolean;
  /** 完整还款计划 */
  installments: RepayInstallment[];
}

/** 全部贷款汇总 */
export interface LoansSummary {
  /** 每月需还合计（当期口径，与单张卡片的「本期应还」一致） */
  monthlyPayment: number;
  /** 待还本金合计 */
  remainingPrincipal: number;
  /** 待还本息合计 */
  remainingAmount: number;
  /** 累计已还本息（含存量贷款历史部分） */
  paidAmount: number;
  /** 累计已还利息（含存量贷款历史部分） */
  paidInterest: number;
  /** 进行中笔数 */
  activeCount: number;
  /** 下期还款（最近的一笔） */
  nextUp: { name: string; date: string; amount: number } | null;
}

export type ToastType = '' | 'success' | 'error';

export type SortKey =
  | 'purchase_desc'
  | 'purchase_asc'
  | 'daily_desc'
  | 'daily_asc'
  | 'price_desc'
  | 'days_desc';

export type StatusFilter = 'all' | DeviceStatus;

/** 导出 / 导入备份的文件结构 */
export interface BackupFile {
  app: string;
  version: number;
  exportedAt: string;
  devices: Device[];
  /** 贷款记录（可选，兼容旧版备份文件） */
  loans?: LoanRecord[];
}
