import type { SecondProjectId } from "./types";

export type ChinaBlueprintId =
  | "southwest_agri"
  | "tibet_hypoxic"
  | "xinjiang_recovery"
  | "east_tech_corridor"
  | "marine_intertidal"
  | "marine_defense"
  | "marine_purification"
  | "marine_undersea_city";

export type BlueprintDomain = "land" | "marine";
export type BlueprintStage = "deployable" | "theory_term3" | "horizon";

export interface BlueprintGeoArc {
  id: string;
  label: string;
  color: string;
  kind: "macro_divide" | "region_border" | "arrow" | "marine_link";
  points: [number, number][]; // [lon, lat]
  dashed?: boolean;
}

export interface ChinaBlueprintSite {
  id: ChinaBlueprintId;
  domain: BlueprintDomain;
  macroZone: "west_agri" | "east_tech" | "marine";
  macroLabel: string;
  projectLink: SecondProjectId;
  name: string;
  shortName: string;
  region: string;
  color: string;
  badge: string;
  stage: BlueprintStage;
  stageLabel: string;
  coords: [number, number]; // [lon, lat]
  focusDistance: number;
  summary: string;
  pillars: string[];
  actionCost: number;
  treasuryCost: number;
  effects: {
    research?: number;
    approval?: number;
    debt?: number;
  };
  term3Note?: string;
}

export const CHINA_MACRO_ZONES = [
  {
    id: "west_agri" as const,
    index: "1",
    name: "西部 · 农业与航天前沿带",
    shortName: "1 · 农业",
    color: "#5fe3b8",
    coords: [94.5, 34.5] as [number, number],
    description: "涵盖西南三镇、西藏与新疆：以中科院无土栽培-AI 试验、高原无氧太空农业模拟与新疆太空回收物流为核心。",
  },
  {
    id: "east_tech" as const,
    index: "2",
    name: "东部 · 核心科技走廊",
    shortName: "2 · 科技",
    color: "#f4be6a",
    coords: [116.4, 28.0] as [number, number],
    description: "覆盖华北与东南：聚焦类 EUV 光刻机攻关、超级芯片与稀土科技，以及覆盖华北东南的 AI 仿生机器人与中央 AI 管理系统。",
  },
] as const;

export const CHINA_BLUEPRINT_ARCS: BlueprintGeoArc[] = [
  // 手绘红色南北分界线：西农业(1) / 东科技(2)
  {
    id: "macro-east-west-divide",
    label: "农业 / 科技东西分界线",
    color: "#f26b8a",
    kind: "macro_divide",
    points: [
      [108.6, 40.8],
      [107.6, 36.8],
      [107.8, 33.0],
      [108.8, 29.4],
      [109.8, 25.5],
      [110.9, 21.6],
    ],
  },
  // 手绘淡紫区划线：新疆—西藏—西南—东部
  {
    id: "region-xinjiang-tibet",
    label: "新疆—高原区划边界",
    color: "#c69ef5",
    kind: "region_border",
    points: [
      [79.5, 36.2],
      [85.0, 36.6],
      [91.8, 37.8],
      [97.8, 39.2],
      [100.8, 41.2],
    ],
  },
  {
    id: "region-tibet-southwest",
    label: "青藏—西南分界",
    color: "#c69ef5",
    kind: "region_border",
    points: [
      [97.8, 39.2],
      [99.4, 34.8],
      [99.8, 30.8],
      [98.6, 26.5],
    ],
  },
  {
    id: "region-north-southeast",
    label: "华北—东南协作带",
    color: "#c69ef5",
    kind: "region_border",
    points: [
      [108.4, 31.8],
      [113.2, 30.8],
      [117.6, 30.5],
      [121.2, 31.2],
    ],
  },
  // 手绘蓝箭头：指向新疆太空回收中心
  {
    id: "arrow-xinjiang-recovery",
    label: "新疆太空回收着陆走廊",
    color: "#4fb8ff",
    kind: "arrow",
    points: [
      [95.5, 46.8],
      [91.4, 44.8],
      [87.6, 43.2],
    ],
  },
  // 手绘三条绿色辐射箭头：西南三镇（川滇桂）无土栽培-AI 经验向西南山地与邻区推广
  {
    id: "arrow-southwest-west",
    label: "西南无土栽培辐射（西线）",
    color: "#5fe3b8",
    kind: "arrow",
    points: [
      [103.5, 27.6],
      [100.8, 25.0],
      [97.6, 22.8],
    ],
  },
  {
    id: "arrow-southwest-south",
    label: "西南无土栽培辐射（南线）",
    color: "#5fe3b8",
    kind: "arrow",
    points: [
      [104.2, 27.4],
      [102.8, 23.6],
      [101.6, 19.8],
    ],
  },
  {
    id: "arrow-southwest-gulf",
    label: "西南无土栽培辐射（北部湾线）",
    color: "#5fe3b8",
    kind: "arrow",
    points: [
      [105.6, 26.8],
      [107.4, 24.0],
      [108.9, 21.1],
    ],
  },
  // 渤海 ↔ 北部湾海底保护监测联动线（紫色）
  {
    id: "marine-bohai-beibu-link",
    label: "渤海—北部湾海底保护监测网",
    color: "#b77cff",
    kind: "marine_link",
    dashed: true,
    points: [
      [119.6, 38.6],
      [122.0, 32.8],
      [120.2, 26.2],
      [115.2, 21.5],
      [109.4, 20.6],
    ],
  },
];

export const CHINA_BLUEPRINT_SITES: ChinaBlueprintSite[] = [
  {
    id: "southwest_agri",
    domain: "land",
    macroZone: "west_agri",
    macroLabel: "1 · 西部农业带",
    projectLink: "welfare",
    name: "西南三镇 · 无土栽培-AI 试验区",
    shortName: "西南三镇试验区",
    region: "云南 · 广西 · 四川",
    color: "#5fe3b8",
    badge: "中科院 · 农业科技",
    stage: "deployable",
    stageLabel: "第二任期可部署",
    coords: [104.2, 26.2],
    focusDistance: 6.2,
    summary: "将中科院农业科技与无土栽培机会优先布局给“西南三镇”（云南、广西、四川），面向山地多、科研底子薄的地区建设“无土栽培-AI 科技”试验区，试炼成熟后逐步推广至西南多山省份。",
    pillars: [
      "中科院—农业科技—无土栽培西南专项试点",
      "山地立体 AI 温室与赛博农业自动调度系统",
      "试点成熟后沿西南山川省份梯度辐射推广",
    ],
    actionCost: 1,
    treasuryCost: 12,
    effects: { research: 14, approval: 6 },
  },
  {
    id: "tibet_hypoxic",
    domain: "land",
    macroZone: "west_agri",
    macroLabel: "1 · 西部农业带",
    projectLink: "welfare",
    name: "西藏 · 无氧环境模拟空间",
    shortName: "西藏无氧模拟",
    region: "西藏高原",
    color: "#7cd4ff",
    badge: "太空／月球农业铺垫",
    stage: "deployable",
    stageLabel: "第二任期可部署",
    coords: [91.1, 29.7],
    focusDistance: 6.3,
    summary: "在西藏设立“无氧环境模拟空间”，依托高海拔低气压与极端环境模拟太空及月球条件，开展闭环无土栽培试验，为未来轨道站与月球基地的太空无土栽培项目打下前置基础。",
    pillars: [
      "高原低氧／无氧密闭舱段与月球微重力模拟参数",
      "闭环营养液与极端光照条件无土栽培验证",
      "直连地月轨道移民局与月面基地生态补给线",
    ],
    actionCost: 1,
    treasuryCost: 14,
    effects: { research: 16, approval: 4 },
  },
  {
    id: "xinjiang_recovery",
    domain: "land",
    macroZone: "west_agri",
    macroLabel: "1 · 西部航天前沿",
    projectLink: "spacex",
    name: "新疆 · 太空回收中心",
    shortName: "新疆太空回收",
    region: "新疆回收物流带",
    color: "#4fb8ff",
    badge: "类 SpaceX 回收与物流",
    stage: "deployable",
    stageLabel: "第二任期可部署",
    coords: [87.6, 43.2],
    focusDistance: 6.4,
    summary: "在新疆设立太空回收中心，发射与回收“类 SpaceX”可复用设备，并结合内陆大通道运输物流压低全链路发射成本，初步尝试面向太空空间站的常态化运输物流项目。",
    pillars: [
      "类 SpaceX 垂直回收与箭体快速检修翻新基地",
      "陆空联运物流体系持续压低单位载荷成本",
      "初步尝试太空空间站常态化货运与运输物流",
    ],
    actionCost: 1,
    treasuryCost: 16,
    effects: { research: 15, debt: -10 },
  },
  {
    id: "east_tech_corridor",
    domain: "land",
    macroZone: "east_tech",
    macroLabel: "2 · 东部科技带",
    projectLink: "ai",
    name: "华北与东南 · 核心科技走廊",
    shortName: "华北东南科技带",
    region: "华北 · 东南沿海",
    color: "#f4be6a",
    badge: "光刻 · 芯片 · 中央 AI",
    stage: "deployable",
    stageLabel: "第二任期可部署",
    coords: [117.6, 34.8],
    focusDistance: 6.4,
    summary: "以华北和东南为东翼科技引擎，集中落实类 EUV 极紫外线光刻机攻关、超级芯片与稀土科技协同升级，并部署覆盖整个华北与东南的 AI 仿生机器人及中央 AI 管理系统。",
    pillars: [
      "1. “类 EUV（极紫外线光刻机）”工程研究落实",
      "2. 超级芯片架构 + 稀土材料科技协同突破",
      "3. AI 仿生机器人 + 中央 AI 管理系统（覆盖华北与东南）",
    ],
    actionCost: 1,
    treasuryCost: 20,
    effects: { research: 22, approval: 6 },
  },
  {
    id: "marine_intertidal",
    domain: "marine",
    macroZone: "marine",
    macroLabel: "海洋 · 绿色基地",
    projectLink: "ocean",
    name: "潮间带基地总部（北部湾）",
    shortName: "潮间带基地总部",
    region: "北部湾深海勘探总部",
    color: "#47e39c",
    badge: "绿色 · 深海勘探总部",
    stage: "deployable",
    stageLabel: "第二任期可部署",
    coords: [108.5, 21.6],
    focusDistance: 5.8,
    summary: "地图绿色节点。设立潮间带基地总部，作为北部湾深海勘探的指挥与科考总枢纽，衔接近岸生态观测与深海潜器作业。",
    pillars: [
      "北部湾深海勘探与样本库指挥总部",
      "潮间带—大陆架梯度科考与补给码头",
      "与西南三镇科研网络联动共享海洋数据",
    ],
    actionCost: 1,
    treasuryCost: 12,
    effects: { research: 12, approval: 4 },
  },
  {
    id: "marine_defense",
    domain: "marine",
    macroZone: "marine",
    macroLabel: "海洋 · 紫色基地",
    projectLink: "ocean",
    name: "军事检测中心（北部湾／渤海）",
    shortName: "海底军事检测中心",
    region: "北部湾 · 渤海海底保护",
    color: "#b77cff",
    badge: "紫色 · 双海区海底保护",
    stage: "deployable",
    stageLabel: "第二任期可部署",
    coords: [119.6, 38.6],
    focusDistance: 6.1,
    summary: "地图紫色节点。构建覆盖北部湾与渤海的双海区海底保护与水下监测中心，守护海底科研站、通信光缆与近海安全。",
    pillars: [
      "北部湾海底保护与水下声呐监测阵列",
      "渤海海底保护与全天候水下目标预警",
      "南北双海区海底防护数据实时联动",
    ],
    actionCost: 1,
    treasuryCost: 14,
    effects: { approval: 7, research: 8 },
  },
  {
    id: "marine_purification",
    domain: "marine",
    macroZone: "marine",
    macroLabel: "海洋 · 粉色基地",
    projectLink: "ocean",
    name: "净化中心 · 洋流核污染计划装置",
    shortName: "海洋净化中心",
    region: "北部湾外缘 · 洋流入口",
    color: "#ff7ab8",
    badge: "粉色 · 理论立项 / 第三任期装机",
    stage: "theory_term3",
    stageLabel: "理论设想 · 第三任期初次装机",
    coords: [114.2, 19.3],
    focusDistance: 5.9,
    summary: "地图粉色节点。设想配备“洋流核污染计划装置”，用于分解海洋微塑料与核污染。因当前科技尚未成熟，第二任期仅完成理论设想与选址论证，计划在第三任期实现初次装机。",
    pillars: [
      "“洋流核污染计划装置”分解微塑料与核污染理论框架",
      "洋流汇聚路径监测与第二任期前置科研归档",
      "明确标注：第二任期不实装，留待第三任期初次装机",
    ],
    actionCost: 0,
    treasuryCost: 6,
    effects: { research: 8, approval: 5 },
    term3Note: "当前科技尚未成熟，本任期仅完成理论预研立项，计划于第三任期实现初次装机。",
  },
  {
    id: "marine_undersea_city",
    domain: "marine",
    macroZone: "marine",
    macroLabel: "海洋 · 远景计划",
    projectLink: "ocean",
    name: "北部湾海底城市计划",
    shortName: "海底城市远景",
    region: "北部湾深海预研区",
    color: "#5cd6e8",
    badge: "陆海协同 · 地质远景论证",
    stage: "horizon",
    stageLabel: "远景预研 · 3000 万年板块周期",
    coords: [107.8, 17.6],
    focusDistance: 5.8,
    summary: "地质评估指出未来板块漂移将使澳大利亚板块向北部湾挤压，但属于约 3000 万年后的远期尺度，当前完全可推进海底城市预研计划，实现陆地资源与海洋资源双轮协同利用。",
    pillars: [
      "澳大利亚板块漂移 3000 万年时间尺度风险评估可控",
      "深海耐压栖息舱与海洋矿产／能源就地开发",
      "陆地—海洋双维度资源协同开发远景蓝图",
    ],
    actionCost: 0,
    treasuryCost: 6,
    effects: { research: 6, approval: 6 },
    term3Note: "地质板块碰撞属于 3000 万年尺度远期事件，当前可安全推进海底城市与陆海资源协同预研。",
  },
];

export const CHINA_BLUEPRINT_MAP = Object.fromEntries(
  CHINA_BLUEPRINT_SITES.map((site) => [site.id, site]),
) as Record<ChinaBlueprintId, ChinaBlueprintSite>;

export const CHINA_BLUEPRINT_IDS = CHINA_BLUEPRINT_SITES.map((site) => site.id);
