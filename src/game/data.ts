import type { BlocDef, BlocId, EventDef, PolicyDef, ProjectDef, ProjectId, Zone } from "./types";

export const BLOCS: BlocDef[] = [
  { id: "china", name: "中国", englishName: "CHINA", color: "#e6b566", population: 14, treasury: 190, debt: 50, approval: 36, research: 58, center: [104, 35], description: "以统一财政、公共科研与工程组织能力推进地球及地月议程。" },
  { id: "eu", name: "欧盟", englishName: "EUROPEAN BLOC", color: "#6ea8d8", population: 5, treasury: 210, debt: 58, approval: 48, research: 44, center: [14, 50], description: "由法国、德国、英国等欧洲国家共同推演，共享本玩法中的财政与科研议程。" },
  { id: "usa", name: "美国", englishName: "UNITED STATES", color: "#82ead7", population: 3, treasury: 300, debt: 80, approval: 31, research: 99, center: [-100, 39], description: "以高科研储备和商业航天能力为优势，同时面对更高的债务与民意压力。" },
  { id: "russia", name: "俄罗斯", englishName: "RUSSIA", color: "#c39bd8", population: 1, treasury: 120, debt: 65, approval: 26, research: 30, center: [90, 58], description: "科研与航天基础仍在，但较低财政余额要求更谨慎地选择政策和投资顺序。" },
];

export const BLOC_MAP = Object.fromEntries(BLOCS.map((bloc) => [bloc.id, bloc])) as Record<BlocId, BlocDef>;

export const ZONE_NAMES: Record<Zone, string> = {
  earth: "地球",
  near: "近地空间",
  lagrange: "地月拉格朗日点",
  moon: "月球",
};

export const PROJECTS: ProjectDef[] = [
  {
    id: "ai", zone: "earth", code: "E-01", name: "人工智能发展计划", shortName: "AI 发展",
    description: "以公共算力、基础模型与治理框架推动通用智能，同时承担就业冲击。",
    milestone: "可信通用智能", costs: [14, 22, 32], research: [6, 10, 16], unlockTurn: 1,
    stageNames: ["公共算力网络", "基础模型突破", "可信通用智能"],
    stageReports: ["国家算力网已并网，科研产出提升。", "基础模型进入产业，经济增长加速。", "通用智能治理框架生效，生产效率大幅提高。"],
  },
  {
    id: "ocean", zone: "earth", code: "E-02", name: "全球海洋探索计划", shortName: "海洋探索",
    description: "建设深潜器、观测网与海底科研站，在资源利用和生态保护之间取舍。",
    milestone: "深海常驻科研站", costs: [12, 18, 28], research: [5, 9, 14], unlockTurn: 1,
    stageNames: ["深渊观测网", "载人深潜舰队", "深海常驻科研站"],
    stageReports: ["海洋观测网覆盖主要海盆。", "深潜舰队带回新物种与矿产数据。", "深海科研站开始运行，蓝色经济形成收入。"],
  },
  {
    id: "spacex", zone: "near", code: "N-01", name: "SpaceX 可复用航天合作", shortName: "复用航天",
    description: "以政府采购和商业合作降低发射成本，逐步建立高频次近地运输能力。",
    milestone: "高频复用运输体系", costs: [18, 26, 36], research: [8, 14, 20], unlockTurn: 1, requiredTotal: 2,
    stageNames: ["商业发射采购", "复用火箭验证", "高频复用运输体系"],
    stageReports: ["商业发射合同激活近地产业。", "复用火箭验证成功，后续计划拨款降低 8%。", "运输体系成熟，后续计划拨款降低 16%。"],
  },
  {
    id: "farside", zone: "moon", code: "M-01", name: "月球远地点勘探计划", shortName: "远地点勘探",
    description: "部署中继通信与无人探测器，绘制月球背面资源及永久阴影区地图。",
    milestone: "月球背面资源图谱", costs: [24, 34, 46], research: [12, 18, 26], unlockTurn: 3, requiredTotal: 4,
    requiredStages: { spacex: 1 }, stageNames: ["中继通信星座", "背面无人着陆", "永久阴影区勘探"],
    stageReports: ["地月中继链路已经建立。", "无人着陆器完成月球背面采样。", "水冰与稀有资源图谱为载人任务铺路。"],
  },
  {
    id: "lagrange", zone: "lagrange", code: "L-01", name: "拉格朗日点移民局计划", shortName: "移民局计划",
    description: "在地月拉格朗日点建设中转站、居住舱与移民管理机构，开启长期太空驻留。",
    milestone: "轨道移民常驻", costs: [32, 44, 58], research: [18, 26, 34], unlockTurn: 6, requiredTotal: 7,
    requiredStages: { spacex: 3, ai: 2 }, minCooperation: 52,
    stageNames: ["地月中转站", "旋转居住舱", "轨道移民常驻"],
    stageReports: ["中转站开放，地月航程更安全。", "居住舱开始轮换驻留，国际合作提升。", "首批轨道移民抵达，人类成为跨行星物种。"],
  },
  {
    id: "crew", zone: "moon", code: "M-02", name: "载人登月计划", shortName: "载人登月",
    description: "整合复用运输、月背勘探与生命保障技术，执行可持续的载人登月任务。",
    milestone: "载人登月与返回", costs: [40, 56, 76], research: [22, 32, 44], unlockTurn: 8, requiredTotal: 9,
    requiredStages: { spacex: 2, farside: 2 }, minCooperation: 58,
    stageNames: ["无人综合验证", "载人绕月飞行", "载人登月与返回"],
    stageReports: ["全系统无人验证完成，风险显著下降。", "载人飞船完成绕月飞行并安全返回。", "航天员踏上月面并安全归来，任期目标达成。"],
  },
];

export const PROJECT_MAP = Object.fromEntries(PROJECTS.map((p) => [p.id, p])) as Record<ProjectId, ProjectDef>;

export const POLICIES: PolicyDef[] = [
  { id: "balanced", name: "稳健预算", tag: "均衡", description: "维持现有税制与支出结构，不制造额外波动。", revenue: 0, research: 0, approval: 0, cooperation: 0 },
  { id: "research", name: "科研优先", tag: "发展", description: "压缩行政开支投入科研。每季科研 +6，财政 -7，民意 -1。", revenue: -7, research: 6, approval: -1, cooperation: 0 },
  { id: "welfare", name: "公共信托", tag: "民生", description: "用分红与社会保障换取共识。每季财政 -9，民意 +4，合作 +1。", revenue: -9, research: 0, approval: 4, cooperation: 1 },
  { id: "austerity", name: "紧缩预算", tag: "财政", description: "冻结公共支出偿债。每季财政 +9，科研 -2，民意 -4，合作 -1。", revenue: 9, research: -2, approval: -4, cooperation: -1 },
];

export const EVENTS: EventDef[] = [
  {
    id: "ai_ethics", zone: "earth", kicker: "地球 · 技术治理", title: "算法权力听证会",
    body: "基础模型开始参与信贷、招聘与公共管理。议会要求你回答：创新速度与社会问责，哪一个优先？",
    requiresProject: "ai", requiresStage: 1, once: true,
    choices: [
      { id: "regulate", label: "建立算法审计署", detail: "财政 -8 · 民意 +7 · 科研 +5", effects: { treasury: -8, approval: 7, research: 5 }, result: "独立审计恢复公众信任，也沉淀了新的治理知识。" },
      { id: "accelerate", label: "先发展，后治理", detail: "经济 +9 · 科研 +8 · 民意 -8", effects: { economy: 9, research: 8, approval: -8 }, result: "产业快速扩张，但反对党开始组织算法问责运动。" },
      { id: "treaty", label: "推动国际安全公约", detail: "合作 +9 · 科研 +3 · 经济 -3", effects: { cooperation: 9, research: 3, economy: -3 }, result: "共同安全标准达成，部分低合规产业退出市场。" },
    ],
  },
  {
    id: "automation", zone: "earth", kicker: "地球 · 劳工市场", title: "自动化失业浪潮",
    body: "港口与客服行业出现集中裁员。工会要求分享 AI 红利，财政部则警告福利支出会压缩航天预算。",
    requiresProject: "ai", requiresStage: 2, once: true,
    choices: [
      { id: "dividend", label: "发放自动化红利", detail: "财政 -18 · 民意 +12 · 合作 +2", effects: { treasury: -18, approval: 12, cooperation: 2 }, result: "红利暂时稳定社会，技术进步被更广泛地接受。" },
      { id: "retrain", label: "全民转岗教育", detail: "科研 -6 · 财政 -8 · 民意 +6 · 经济 +4", effects: { research: -6, treasury: -8, approval: 6, economy: 4 }, result: "培训计划挤占科研资源，却改善了长期就业。" },
      { id: "market", label: "让市场自行调整", detail: "财政 +8 · 民意 -12 · 经济 +5", effects: { treasury: 8, approval: -12, economy: 5 }, result: "财政压力减轻，街头抗议却迅速蔓延。" },
    ],
  },
  {
    id: "ocean_rights", zone: "earth", kicker: "地球 · 深海外交", title: "海底矿权争端",
    body: "深潜器发现高价值结核矿带。环保组织要求暂缓开采，企业联盟则承诺用 royalties 填补财政缺口。",
    requiresProject: "ocean", requiresStage: 1, once: true,
    choices: [
      { id: "protect", label: "划定海洋保护区", detail: "民意 +8 · 合作 +6 · 财政 -6", effects: { approval: 8, cooperation: 6, treasury: -6 }, result: "保护协定赢得国际声誉，短期收益被主动放弃。" },
      { id: "license", label: "拍卖有限开采许可", detail: "财政 +24 · 经济 +4 · 民意 -6 · 合作 -4", effects: { treasury: 24, economy: 4, approval: -6, cooperation: -4 }, result: "许可收入充实国库，海洋生态争议仍未平息。" },
      { id: "science", label: "保留为国际科研区", detail: "科研 +12 · 合作 +8 · 财政 -10", effects: { research: 12, cooperation: 8, treasury: -10 }, result: "开放数据推动科研突破，也为后续谈判积累信任。" },
    ],
  },
  {
    id: "launch_market", zone: "near", kicker: "近地空间 · 产业政策", title: "商业发射价格战",
    body: "SpaceX 与新兴发射商同时压低报价。低价能加快计划，但过度依赖单一供应商也会形成新的政治风险。",
    requiresProject: "spacex", requiresStage: 1, once: true,
    choices: [
      { id: "multi", label: "扶持多元供应商", detail: "财政 -12 · 合作 +5 · 科研 +7", effects: { treasury: -12, cooperation: 5, research: 7 }, result: "竞争机制保留了产业韧性，技术路线更加多样。" },
      { id: "bulk", label: "签订长期低价合同", detail: "财政 +16 · 经济 +5 · 合作 -5", effects: { treasury: 16, economy: 5, cooperation: -5 }, result: "大宗合同节约预算，但竞争对手警告市场正在被锁定。" },
    ],
  },
  {
    id: "debris", zone: "near", kicker: "近地空间 · 紧急会议", title: "轨道碎片预警",
    body: "一次反卫星试验留下碎片云，商业星座被迫变轨。国际社会等待你的政府表态。",
    requiresProject: "spacex", requiresStage: 2, once: true,
    choices: [
      { id: "cleanup", label: "资助主动清理任务", detail: "财政 -15 · 科研 +8 · 合作 +8", effects: { treasury: -15, research: 8, cooperation: 8 }, result: "清理任务成为新的国际公共产品。" },
      { id: "avoid", label: "仅为本国卫星投保", detail: "财政 -5 · 民意 +3 · 合作 -7", effects: { treasury: -5, approval: 3, cooperation: -7 }, result: "国内资产得到保障，但多边谈判陷入僵局。" },
    ],
  },
  {
    id: "lunar_charter", zone: "moon", kicker: "月球 · 外层空间法", title: "月面资源宪章",
    body: "勘探数据证明水冰具有战略价值。各国就是否允许排他性开采权争执不下。",
    requiresProject: "farside", requiresStage: 2, once: true,
    choices: [
      { id: "share", label: "坚持资源共享", detail: "合作 +12 · 民意 +4 · 财政 -8", effects: { cooperation: 12, approval: 4, treasury: -8 }, result: "共享机制降低了任务成本，也限制了独占收益。" },
      { id: "claim", label: "主张先驱者权益", detail: "财政 +20 · 经济 +6 · 合作 -12", effects: { treasury: 20, economy: 6, cooperation: -12 }, result: "资源预期推高债券需求，外交关系却明显降温。" },
    ],
  },
  {
    id: "lagrange_migration", zone: "lagrange", kicker: "拉格朗日点 · 社会实验", title: "谁有资格成为轨道移民？",
    body: "中转站即将开放。科学委员会主张专业筛选，民间则要求抽签，以避免太空居住权成为富人的特权。",
    requiresProject: "lagrange", requiresStage: 1, once: true,
    choices: [
      { id: "lottery", label: "全球公开抽签", detail: "民意 +12 · 合作 +7 · 科研 -4", effects: { approval: 12, cooperation: 7, research: -4 }, result: "抽签仪式成为全球盛事，培训成本随之上升。" },
      { id: "skills", label: "按技能严格筛选", detail: "科研 +12 · 经济 +4 · 民意 -7", effects: { research: 12, economy: 4, approval: -7 }, result: "任务效率提高，关于机会平等的争论仍在持续。" },
    ],
  },
  {
    id: "election", zone: "earth", kicker: "地球 · 中期选举", title: "任期中段授权",
    body: "选民开始质疑长期投入。你可以用民生承诺稳住支持率，也可以坚持向公众解释太空议程的长期价值。",
    minTurn: 8, once: true,
    choices: [
      { id: "promise", label: "追加民生承诺", detail: "财政 -20 · 民意 +14", effects: { treasury: -20, approval: 14 }, result: "政府赢得喘息空间，财政部重新提高了风险预警。" },
      { id: "campaign", label: "公开全部任务数据", detail: "科研 +5 · 合作 +5 · 民意 +5", effects: { research: 5, cooperation: 5, approval: 5 }, result: "透明发布提升了议程的公共认同。" },
      { id: "austerity", label: "强调财政纪律", detail: "财政 +18 · 民意 -9 · 债务 -8", effects: { treasury: 18, approval: -9, debt: -8 }, result: "市场欢迎紧缩信号，选民却并不买账。" },
    ],
  },
  {
    id: "debt_ceiling", zone: "earth", kicker: "地球 · 财政委员会", title: "债务上限表决",
    body: "债务利息正在挤压科研和民生支出。议会只愿意在明确代价下提高上限。",
    minTurn: 12, once: true,
    choices: [
      { id: "issue", label: "发行长期建设债券", detail: "财政 +45 · 债务 +55 · 民意 -3", effects: { treasury: 45, debt: 55, approval: -3 }, result: "长期资金到账，但未来季度的利息负担加重。" },
      { id: "tax", label: "征收数字服务税", detail: "财政 +26 · 经济 -5 · 合作 -3", effects: { treasury: 26, economy: -5, cooperation: -3 }, result: "新税改善现金流，科技产业警告投资将外流。" },
      { id: "cuts", label: "冻结非必要支出", detail: "财政 +12 · 科研 -8 · 民意 -5", effects: { treasury: 12, research: -8, approval: -5 }, result: "支出冻结赢得时间，多个研究团队被迫缩减规模。" },
    ],
  },
  {
    id: "fusion", zone: "earth", kicker: "地球 · 能源突破", title: "聚变中试堆并网",
    body: "公共算力帮助材料团队缩短了实验周期。能源部门申请专项资金建设首座商业示范堆。",
    requiresProject: "ai", requiresStage: 2, minTurn: 10, once: true,
    choices: [
      { id: "build", label: "批准示范堆建设", detail: "财政 -24 · 经济 +14 · 民意 +5", effects: { treasury: -24, economy: 14, approval: 5 }, result: "清洁能源预期推高长期增长，短期赤字扩大。" },
      { id: "license", label: "向企业授权技术", detail: "财政 +20 · 科研 -5 · 经济 +6", effects: { treasury: 20, research: -5, economy: 6 }, result: "技术授权带来收入，公共研究团队失去部分骨干。" },
    ],
  },
  {
    id: "open_science", zone: "earth", kicker: "地球 · 科学共同体", title: "开放科学倡议",
    body: "多国科研机构提议共享观测数据。开放将加速研究，却也可能削弱本国产业的先发优势。",
    minTurn: 4, once: true,
    choices: [
      { id: "open", label: "全面开放公共数据", detail: "科研 +12 · 合作 +10 · 经济 -3", effects: { research: 12, cooperation: 10, economy: -3 }, result: "全球研究者共同验证成果，合作网络显著扩大。" },
      { id: "limited", label: "保留关键数据", detail: "经济 +5 · 科研 +3 · 合作 -6", effects: { economy: 5, research: 3, cooperation: -6 }, result: "国内产业保住优势，国际伙伴降低了数据共享级别。" },
    ],
  },
  {
    id: "market_boom", zone: "earth", kicker: "地球 · 宏观经济", title: "技术投资过热",
    body: "资本市场涌向 AI 与商业航天，税收增加的同时，泡沫风险也在积累。",
    minTurn: 6,
    choices: [
      { id: "windfall", label: "将超额税收纳入预算", detail: "财政 +22 · 经济 +3 · 民意 -2", effects: { treasury: 22, economy: 3, approval: -2 }, result: "超额收入缓解财政压力，监管部门保持谨慎。" },
      { id: "cool", label: "提高系统重要性准备金", detail: "财政 +8 · 经济 -4 · 民意 +4", effects: { treasury: 8, economy: -4, approval: 4 }, result: "市场热度下降，金融体系更加稳健。" },
    ],
  },
  {
    id: "summit", zone: "earth", kicker: "地球 · 多边外交", title: "地月治理峰会",
    body: "各国希望建立长期协调机制。主办峰会需要资金，但可以降低后续任务的谈判成本。",
    minTurn: 5,
    choices: [
      { id: "host", label: "主办全球峰会", detail: "财政 -12 · 合作 +11 · 民意 +2", effects: { treasury: -12, cooperation: 11, approval: 2 }, result: "新协调机制成立，多项联合任务进入谈判。" },
      { id: "attend", label: "派低级别代表团", detail: "财政 +4 · 合作 -4", effects: { treasury: 4, cooperation: -4 }, result: "预算得以保留，但议程主导权旁落。" },
    ],
  },
];

export const EVENT_MAP = Object.fromEntries(EVENTS.map((e) => [e.id, e])) as Record<string, EventDef>;
