import type { SecondEventDef, SecondProjectId, SecondTermState } from "./types";

export const SECOND_TERM_START = 2019;
export const SECOND_TERM_END = 2036;
export const SETTLEMENTS_PER_YEAR = 10;
export const SECOND_TERM_MAX_SETTLEMENTS = (SECOND_TERM_END - SECOND_TERM_START) * SETTLEMENTS_PER_YEAR;

export const initialSecondTermState = (): SecondTermState => ({
  year: SECOND_TERM_START,
  settlements: 0,
  quantumComputers: [],
  quantumMechanics: [],
  chipPurchases: [],
  algorithmEvents: [],
  resolvedEvents: [],
  pendingEvents: [],
  taiwanFocused: false,
  taiwanPanel: null,
  tsmcOpen: false,
  chinaBlueprint: [],
  blueprintOverlay: false,
  focusedSite: null,
});

export const SECOND_PROJECTS: { id: SecondProjectId; code: string; name: string; description: string }[] = [
  { id: "ai", code: "W-01", name: "AI 发展", description: "量子科学、先进芯片与大数据推演算法共同构成第二任期的技术主线。" },
  { id: "ocean", code: "W-02", name: "海洋探索", description: "围绕生物科研与制药、海底地形勘探和蛟龙号设备研发建设深海能力。" },
  { id: "welfare", code: "W-03", name: "民生建设", description: "通过铁路局、教育局与中科院协调公共基础设施、教育和科研体系。" },
  { id: "spacex", code: "W-04", name: "复用航天", description: "分别推演军用航天与民用航天的运输、发射和复用能力。" },
];

export const SECOND_SECTIONS: Record<Exclude<SecondProjectId, "ai">, { id: string; name: string; description: string }[]> = {
  ocean: [
    { id: "biomed", name: "生物科研与制药", description: "建立深海生物样本库，研究极端环境活性物质，推进海洋药物筛选与公共科研合作。" },
    { id: "mapping", name: "海底地形勘探", description: "综合声呐、深潜器与海底观测网，持续完善海盆、海沟和资源区地形资料。" },
    { id: "jiaolong", name: "蛟龙号设备研发", description: "改进载人深潜器的生命保障、导航、机械臂与样本采集系统，支持重复深海任务。" },
  ],
  welfare: [
    { id: "railway", name: "铁路局", description: "统筹铁路建设、运输组织和公共投资，维持跨区域人员与物资流动。" },
    { id: "education", name: "教育局", description: "协调基础教育、高等教育与人才培训，为长期科技发展提供公共教育支撑。" },
    { id: "cas", name: "中科院", description: "组织基础科学和前沿工程研究，连接公共科研机构与国家重大项目。" },
  ],
  spacex: [
    { id: "military", name: "军用航天", description: "推演军用发射、在轨保障和战略运输体系，突出安全、冗余与快速响应。" },
    { id: "civilian", name: "民用航天", description: "发展商业发射、复用运输和公共空间服务，以高频任务摊薄进入空间的成本。" },
  ],
};

export const QUANTUM_COMPUTERS: Record<number, { title: string; body: string }> = {
  2019: {
    title: "首次实验宣称“量子优越性”",
    body: "Google AI Quantum 在《Nature》发表 53 比特超导处理器 Sycamore（悬铃木）；随机量子线路采样任务 200 秒完成，当时估算经典最强超算需约 1 万年，人类首次实验演示量子计算优越性。",
  },
  2020: {
    title: "光量子路线实现优越性",
    body: "2020.12.04：中国科大潘建伟、陆朝阳团队发布 76 光子光量子原型机“九章”，求解高斯玻色采样；国际首次在光学体系实现量子优越性，等效速度比悬铃木快约 100 亿倍，严格规避了原方案的样本数量漏洞，成果登《Science》。",
  },
  2021: {
    title: "中国双路线并进",
    body: "2021.06：九章二号，探测光子数提升至 113 个，具备相位可编程能力，量子优势比达 10¹⁰，刷新光量子纪录。2021.10–11：先发布 56 比特超导原型机“祖冲之号”；随后祖冲之二号（66 比特）在超导体系实现量子优越性。中国成为全球唯一在超导、光量子两条路线均达到量子优越性的国家。",
  },
  2022: {
    title: "硬件规模扩张期",
    body: "1. IBM 推出 433 比特 Osprey 处理器；各团队推进量子纠错、量子化学／量子模拟的小规模原理验证。2. 基础理论侧见上文：2022 年诺奖授予量子纠缠实验。首次实验宣称“量子优越性”。",
  },
  2023: {
    title: "超导／光量子优势再刷新，纠错体系起步",
    body: "1. 2023.03：祖冲之三号（105 比特、182 耦合器），完成 83 比特、32 层随机线路采样；速度超当前最强超算 10¹⁵ 倍，超 Google 同期成果 6 个数量级，为超导体系最强优越性基准；两比特门保真度 99.62%，同步推进距离 7 表面码纠错实验。2. 2023：九章三号，255 光子，量子优势超出经典超算 10¹⁶ 数量级。",
  },
  2024: {
    title: "量子纠错跨过阈值",
    body: "1. 2024.10：Google 67 比特新 Sycamore，再次演示超经典超算 9 个数量级的量子优越性。2. 2023：九章三号，255 光子，量子优势超出经典超算 10¹⁶ 数量级。",
  },
  2025: {
    title: "超导量子物理获诺奖认可",
    body: "10.07：2025 物理诺奖授予宏观量子隧穿／超导电路方向，确认超导量子比特的科学根基。",
  },
  2026: {
    title: "光量子优势量级再跃升，模块化互联落地",
    body: "2026.05.13：九章四号光量子原型机，首次操纵、探测高达 3050 个光子的量子态；高斯玻色采样速度比当前全球最快超算 El Capitan 快 10⁵⁴ 倍，建立国际最强光量子量子计算优越性，成果登《Nature》。",
  },
};

export const CHIP_DEALS: Record<number, { title: string; action: string; approval: number; debt: number; research: number }> = {
  2019: { title: "7nm 芯片", action: "是否购买 7nm 芯片", approval: 5, debt: 20, research: 5 },
  2020: { title: "5nm 芯片", action: "是否购买 5nm 芯片", approval: 7, debt: 15, research: 7 },
  2021: { title: "3nm 芯片预订", action: "是否预定 3nm 芯片", approval: 10, debt: 0, research: 0 },
  2022: { title: "3nm 芯片预订", action: "是否预定 3nm 芯片", approval: 5, debt: 5, research: -10 },
  2023: { title: "3nm 芯片", action: "是否购买 3nm 芯片", approval: 15, debt: 5, research: 20 },
  2024: { title: "2nm 芯片预订", action: "是否预定 2nm 芯片", approval: 5, debt: 10, research: -10 },
  2025: { title: "2nm 芯片", action: "是否购买 2nm 芯片", approval: 15, debt: 5, research: 20 },
  2026: { title: "1.4nm 芯片预订", action: "是否预定 1.4nm 芯片", approval: 15, debt: 5, research: 20 },
};

export const SECOND_EVENTS: Record<string, SecondEventDef> = {
  trust_jensen: {
    id: "trust_jensen", kicker: "2020 · 芯片领域大事件", title: "是否愿意相信黄仁勋",
    body: "黄仁勋也许会暗中支持我党完成芯片领域的发展。", image: "jensen",
    choices: [{ id: "trust", label: "信任", detail: "财政余额 -10 · 科研储备 +30 · 公共支持 +10%" }],
  },
  quantum_mechanics_2022: {
    id: "quantum_mechanics_2022", kicker: "2022 · 量子力学", title: "纠缠光子实验、验证贝尔不等式违反、开创量子信息科学",
    body: "从实验层面否定定域实在论，证明量子纠缠真实存在，是量子通信、量子计算的理论与实验根基。",
    choices: [{ id: "confirm", label: "确认大事件", detail: "量子力学进度 +1 格 · 不消耗行政力" }],
  },
  quantum_mechanics_2025: {
    id: "quantum_mechanics_2025", kicker: "2025 · 量子力学", title: "在电路中发现宏观量子隧穿效应与能量量子化",
    body: "揭示宏观尺度超导电路中的量子行为，是超导量子比特的物理底层，直接支撑今日 Google／IBM／祖冲之路线。",
    choices: [{ id: "confirm", label: "确认大事件", detail: "量子力学进度 +1 格 · 不消耗行政力" }],
  },
  algorithm_2020: {
    id: "algorithm_2020", kicker: "2020 · AI 大数据推演算法", title: "科技部设立新一代人工智能重大科技项目",
    body: "资助基础算法、多模态、智能芯片、AI for Science。AI 列入“十四五”七大前沿攻关方向。",
    choices: [{ id: "confirm", label: "确认事件", detail: "公共支持 +5% · 科研储备 +10" }],
  },
  algorithm_2023: {
    id: "algorithm_2023", kicker: "2023 · AI 大数据推演算法", title: "《生成式人工智能服务管理暂行办法》",
    body: "划定合规底线，同时明确支持创新、鼓励开源、鼓励算力基础设施建设。",
    choices: [{ id: "confirm", label: "确认事件", detail: "公共支持 +5% · 科研储备 +10" }],
  },
  algorithm_2025: {
    id: "algorithm_2025", kicker: "2025 · AI 大数据推演算法", title: "AI 大数据推演算法年度部署",
    body: "确认 2025 年算法推演部署，汇总多模态、智能芯片与 AI for Science 的年度进展，完成本阶段科技议程。",
    choices: [{ id: "confirm", label: "确认事件", detail: "公共支持 +5% · 科研储备 +10" }],
  },
  nvidia_dispute_2027: {
    id: "nvidia_dispute_2027", kicker: "2027 · 芯片供应大事件", title: "黄仁勋陷入两党争议",
    body: "由于高层变动，预售的 1.4nm 芯片受到影响。", image: "nvidia",
    choices: [
      { id: "accept", label: "接受代价", detail: "财政余额 -50 · 科研储备 +30 · 政府债务 -100" },
      { id: "reject", label: "不接受代价", detail: "财政、科研与公共支持不变 · 政府债务 +50" },
    ],
  },
};

export function eventsForYear(year: number, china: boolean): string[] {
  const events: string[] = [];
  if (china && year === 2020) events.push("trust_jensen");
  if (year === 2022 || year === 2025) events.push(`quantum_mechanics_${year}`);
  if (china && [2020, 2023, 2025].includes(year)) events.push(`algorithm_${year}`);
  if (china && year === 2027) events.push("nvidia_dispute_2027");
  return events;
}
