export type Phase = "title" | "playing" | "paused" | "victory" | "gameover";
export type Zone = "earth" | "near" | "lagrange" | "moon";
export type ProjectId = "ai" | "ocean" | "spacex" | "lagrange" | "farside" | "crew";
export type SecondProjectId = "ai" | "ocean" | "welfare" | "spacex";
export type Term = 1 | 2;
export type TaiwanPanel = "taiwan" | "chip" | null;
export type PolicyId = "balanced" | "research" | "welfare" | "austerity";
export type BlocId = "china" | "eu" | "usa" | "russia";
export type LunarScienceEventId = "lpsc_2011" | "epsc_dps_2011" | "gld100_2012";
export type ChangeMissionEventId = "change1_2007" | "change2_2012" | "lunar_mapping";
export interface LunarMappingState {
  active: boolean;
  completed: boolean;
  progress: number;
}
export type Metric = "treasury" | "research" | "approval" | "cooperation" | "economy" | "debt";

export interface ProjectDef {
  id: ProjectId;
  zone: Zone;
  code: string;
  name: string;
  shortName: string;
  description: string;
  milestone: string;
  costs: number[];
  research: number[];
  unlockTurn: number;
  requiredStages?: Partial<Record<ProjectId, number>>;
  requiredTotal?: number;
  minCooperation?: number;
  stageNames: string[];
  stageReports: string[];
}

export interface PolicyDef {
  id: PolicyId;
  name: string;
  tag: string;
  description: string;
  revenue: number;
  research: number;
  approval: number;
  cooperation: number;
}

export interface BlocDef {
  id: BlocId;
  name: string;
  englishName: string;
  color: string;
  population: number;
  treasury: number;
  debt: number;
  approval: number;
  research: number;
  center: [number, number];
  description: string;
}

export type Effects = Partial<Record<Metric, number>>;

export interface EventChoice {
  id: string;
  label: string;
  detail: string;
  effects: Effects;
  result: string;
  minCooperation?: number;
}

export interface EventDef {
  id: string;
  zone: Zone;
  kicker: string;
  title: string;
  body: string;
  minTurn?: number;
  requiresProject?: ProjectId;
  requiresStage?: number;
  once?: boolean;
  choices: EventChoice[];
}

export interface LogEntry {
  turn: number;
  text: string;
  tone: "neutral" | "good" | "warn";
}

export interface ActorState {
  population: number;
  treasury: number;
  research: number;
  approval: number;
  cooperation: number;
  economy: number;
  debt: number;
  actions: number;
  maxActions: number;
  policy: PolicyId;
  policyChanged: boolean;
  projects: Record<ProjectId, number>;
  investedThisTurn: ProjectId[];
  currentEvent: string | null;
  seenEvents: string[];
}

export type ChinaBlueprintId =
  | "southwest_agri"
  | "tibet_hypoxic"
  | "xinjiang_recovery"
  | "east_tech_corridor"
  | "marine_intertidal"
  | "marine_defense"
  | "marine_purification"
  | "marine_undersea_city";

export interface SecondTermState {
  year: number;
  settlements: number;
  quantumComputers: number[];
  quantumMechanics: string[];
  chipPurchases: number[];
  algorithmEvents: string[];
  resolvedEvents: string[];
  pendingEvents: string[];
  taiwanFocused: boolean;
  taiwanPanel: TaiwanPanel;
  tsmcOpen: boolean;
  chinaBlueprint: ChinaBlueprintId[];
  blueprintOverlay: boolean;
  focusedSite: ChinaBlueprintId | null;
}

export interface SecondEventChoice {
  id: string;
  label: string;
  detail: string;
}

export interface SecondEventDef {
  id: string;
  kicker: string;
  title: string;
  body: string;
  image?: "jensen" | "nvidia";
  choices: SecondEventChoice[];
}

export type BlocState = ActorState;

export interface GameSnapshot extends ActorState {
  version: 3;
  term: Term;
  lunarScienceEvent: LunarScienceEventId | null;
  lunarScienceConfirmed: LunarScienceEventId[];
  changeMissionEvent: ChangeMissionEventId | null;
  changeMissionConfirmed: ChangeMissionEventId[];
  lunarMapping: LunarMappingState;
  second: SecondTermState;
  selectedSecondProject: SecondProjectId;
  phase: Phase;
  turn: number;
  maxTurns: number;
  blocs: Record<BlocId, BlocState>;
  controlledBloc: BlocId | null;
  viewedBloc: BlocId | null;
  blocSelectionRequired: boolean;
  switchUsed: boolean;
  selectedProject: ProjectId;
  selectedZone: Zone;
  logs: LogEntry[];
  notice: string;
  noticeTone: "neutral" | "good" | "warn";
  endReason: string;
  rngState: number;
}

export interface ActionResult {
  ok: boolean;
  message: string;
}

export interface GameController {
  getSnapshot(): GameSnapshot;
  subscribe(listener: () => void): () => void;
  startNew(): void;
  startSecondTerm(): void;
  continueSaved(): boolean;
  hasSave(): boolean;
  invest(projectId: ProjectId): ActionResult;
  setPolicy(policyId: PolicyId): ActionResult;
  resolveEvent(choiceId: string): void;
  confirmLunarScienceEvent(): void;
  confirmChangeMissionEvent(): void;
  advanceTurn(): ActionResult;
  selectProject(projectId: ProjectId): void;
  selectSecondProject(projectId: SecondProjectId): void;
  focusTaiwan(panel: "taiwan" | "chip"): void;
  closeTaiwan(): void;
  setTsmcOpen(open: boolean): void;
  toggleChinaBlueprintOverlay(open?: boolean): void;
  focusChinaBlueprintSite(id: ChinaBlueprintId | null): void;
  deployChinaBlueprintSite(id: ChinaBlueprintId): ActionResult;
  unlockQuantumComputer(year: number): ActionResult;
  purchaseChip(year: number): ActionResult;
  resolveSecondEvent(choiceId: string): void;
  selectZone(zone: Zone): void;
  selectBloc(blocId: BlocId): void;
  switchToViewedBloc(): ActionResult;
  pause(): void;
  resume(): void;
  returnToTitle(): void;
  toggleMute(): boolean;
  isMuted(): boolean;
  clearSave(): void;
  toggleGalaxyMode(): boolean;
  isGalaxyMode(): boolean;
  focusGalaxyCore(): void;
}
