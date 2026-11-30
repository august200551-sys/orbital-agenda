import { BLOC_MAP, BLOCS, EVENT_MAP, EVENTS, POLICIES, PROJECTS, PROJECT_MAP } from "./data";
import { CHINA_BLUEPRINT_IDS, CHINA_BLUEPRINT_MAP } from "./china-blueprint";
import {
  CHIP_DEALS, SECOND_EVENTS, SECOND_TERM_MAX_SETTLEMENTS, SECOND_TERM_START,
  SETTLEMENTS_PER_YEAR, eventsForYear, initialSecondTermState,
} from "./second-term";
import { CHANGE_MISSION_SEQUENCE } from "./change-mission";
import { LUNAR_SCIENCE_SEQUENCE } from "./lunar-science";
import { storage } from "./storage";
import type {
  ActionResult, ActorState, BlocId, ChangeMissionEventId, ChinaBlueprintId, EventDef, GameController, GameSnapshot, LunarScienceEventId, Metric,
  PolicyId, ProjectId, SecondProjectId, SecondTermState, Zone,
} from "./types";

const SAVE_KEY = "orbital-mandate-save-v3";
const clamp = (value: number, min = 0, max = 100) => Math.max(min, Math.min(max, value));
const round = (value: number) => Math.round(value);
const emptyProjects = (): Record<ProjectId, number> => ({ ai: 0, ocean: 0, spacex: 0, lagrange: 0, farside: 0, crew: 0 });

function initialBloc(id: BlocId): ActorState {
  const bloc = BLOC_MAP[id];
  return {
    population: bloc.population, treasury: bloc.treasury, research: bloc.research,
    approval: bloc.approval, cooperation: 50, economy: 100, debt: bloc.debt,
    actions: 2, maxActions: 2, policy: "balanced", policyChanged: false,
    projects: emptyProjects(), investedThisTurn: [], currentEvent: null, seenEvents: [],
  };
}

function actorSnapshot(actor: ActorState): ActorState {
  return {
    population: actor.population, treasury: actor.treasury, research: actor.research,
    approval: actor.approval, cooperation: actor.cooperation, economy: actor.economy,
    debt: actor.debt, actions: actor.actions, maxActions: actor.maxActions,
    policy: actor.policy, policyChanged: actor.policyChanged,
    projects: { ...actor.projects }, investedThisTurn: [...actor.investedThisTurn],
    currentEvent: actor.currentEvent, seenEvents: [...actor.seenEvents],
  };
}

function initialState(): GameSnapshot {
  const blocs = Object.fromEntries(BLOCS.map((bloc) => [bloc.id, initialBloc(bloc.id)])) as GameSnapshot["blocs"];
  return {
    ...actorSnapshot(blocs.china), version: 3, term: 1,
    lunarScienceEvent: null, lunarScienceConfirmed: [],
    changeMissionEvent: null, changeMissionConfirmed: [],
    lunarMapping: { active: false, completed: false, progress: 0 },
    second: initialSecondTermState(), selectedSecondProject: "ai",
    phase: "title", turn: 1, maxTurns: 32,
    blocs, controlledBloc: null, viewedBloc: null, blocSelectionRequired: true, switchUsed: false,
    selectedProject: "ai", selectedZone: "earth",
    logs: [{ turn: 1, text: "新一届联合政府就任。请选择领导的地缘政治集团。", tone: "neutral" }],
    notice: "首先选择一个地缘政治集团。", noticeTone: "neutral", endReason: "", rngState: 0x6d2b79f5,
  };
}

function validActor(value: unknown): boolean {
  if (!value || typeof value !== "object") return false;
  const actor = value as Partial<ActorState>;
  const numericKeys = ["population", "treasury", "research", "approval", "cooperation", "economy", "debt", "actions", "maxActions"] as const;
  if (!numericKeys.every((key) => typeof actor[key] === "number" && Number.isFinite(actor[key]))) return false;
  if (!actor.projects || !POLICIES.some((policy) => policy.id === actor.policy)) return false;
  if (actor.currentEvent !== null && !EVENT_MAP[actor.currentEvent ?? ""]) return false;
  if (!Array.isArray(actor.investedThisTurn) || !Array.isArray(actor.seenEvents)) return false;
  return PROJECTS.every((project) => Number.isInteger(actor.projects?.[project.id]) && (actor.projects?.[project.id] ?? -1) >= 0 && (actor.projects?.[project.id] ?? 4) <= 3);
}

function normalizeSecondTerm(value: unknown): SecondTermState {
  const fallback = initialSecondTermState();
  if (!value || typeof value !== "object") return fallback;
  const saved = value as Partial<SecondTermState>;
  const numbers = (input: unknown) => Array.isArray(input) ? input.filter((item): item is number => Number.isInteger(item)) : [];
  const strings = (input: unknown) => Array.isArray(input) ? input.filter((item): item is string => typeof item === "string") : [];
  return {
    year: typeof saved.year === "number" && saved.year >= 2019 && saved.year <= 2036 ? saved.year : 2019,
    settlements: typeof saved.settlements === "number" && saved.settlements >= 0 ? Math.min(SECOND_TERM_MAX_SETTLEMENTS, Math.floor(saved.settlements)) : 0,
    quantumComputers: numbers(saved.quantumComputers),
    quantumMechanics: strings(saved.quantumMechanics),
    chipPurchases: numbers(saved.chipPurchases),
    algorithmEvents: strings(saved.algorithmEvents),
    resolvedEvents: strings(saved.resolvedEvents),
    pendingEvents: strings(saved.pendingEvents).filter((id) => !!SECOND_EVENTS[id]),
    taiwanFocused: saved.taiwanFocused === true,
    taiwanPanel: saved.taiwanPanel === "taiwan" || saved.taiwanPanel === "chip" ? saved.taiwanPanel : null,
    tsmcOpen: saved.tsmcOpen === true,
    chinaBlueprint: strings(saved.chinaBlueprint).filter((id): id is ChinaBlueprintId => CHINA_BLUEPRINT_IDS.includes(id as ChinaBlueprintId)),
    blueprintOverlay: saved.blueprintOverlay === true,
    focusedSite: typeof saved.focusedSite === "string" && CHINA_BLUEPRINT_IDS.includes(saved.focusedSite as ChinaBlueprintId)
      ? (saved.focusedSite as ChinaBlueprintId)
      : null,
  };
}

function normalizeLunarScience(saved: GameSnapshot): Pick<GameSnapshot, "lunarScienceEvent" | "lunarScienceConfirmed"> {
  const savedConfirmed = Array.isArray(saved.lunarScienceConfirmed) ? saved.lunarScienceConfirmed : [];
  const confirmed = LUNAR_SCIENCE_SEQUENCE.filter((id) => savedConfirmed.includes(id));
  const next = LUNAR_SCIENCE_SEQUENCE.find((id) => !confirmed.includes(id)) ?? null;
  const pending = LUNAR_SCIENCE_SEQUENCE.includes(saved.lunarScienceEvent as LunarScienceEventId)
    && !confirmed.includes(saved.lunarScienceEvent as LunarScienceEventId)
    ? saved.lunarScienceEvent
    : null;
  return {
    lunarScienceConfirmed: confirmed,
    // Older saves have no chain fields. New saves always resume the exact unconfirmed step.
    lunarScienceEvent: pending ?? (confirmed.length ? next : null),
  };
}

function normalizeChangeMission(saved: GameSnapshot): Pick<GameSnapshot, "changeMissionEvent" | "changeMissionConfirmed" | "lunarMapping"> {
  const savedConfirmed = Array.isArray(saved.changeMissionConfirmed) ? saved.changeMissionConfirmed : [];
  const confirmed = CHANGE_MISSION_SEQUENCE.filter((id) => savedConfirmed.includes(id));
  const candidate = saved.changeMissionEvent;
  const event = CHANGE_MISSION_SEQUENCE.includes(candidate as ChangeMissionEventId) && !confirmed.includes(candidate as ChangeMissionEventId)
    ? candidate
    : null;
  const raw = saved.lunarMapping;
  const progress = raw && typeof raw.progress === "number" && Number.isFinite(raw.progress)
    ? Math.max(0, Math.min(1, raw.progress))
    : 0;
  const completed = raw?.completed === true || progress >= 1;
  return {
    changeMissionEvent: event,
    changeMissionConfirmed: confirmed,
    lunarMapping: { active: raw?.active === true && !completed, completed, progress: completed ? 1 : progress },
  };
}

function normalizeSave(saved: GameSnapshot): GameSnapshot {
  const term = saved.term === 2 ? 2 : 1;
  return {
    ...saved,
    term,
    ...normalizeLunarScience(saved),
    ...normalizeChangeMission(saved),
    second: normalizeSecondTerm(saved.second),
    selectedSecondProject: ["ai", "ocean", "welfare", "spacex"].includes(saved.selectedSecondProject) ? saved.selectedSecondProject : "ai",
    maxTurns: term === 2 ? SECOND_TERM_MAX_SETTLEMENTS : 32,
  };
}

function validSave(value: unknown): value is GameSnapshot {
  if (!value || typeof value !== "object") return false;
  const state = value as Partial<GameSnapshot>;
  const term = state.term === 2 ? 2 : 1;
  const maxTurns = term === 2 ? SECOND_TERM_MAX_SETTLEMENTS + 1 : 32;
  if (state.version !== 3 || typeof state.turn !== "number" || !Number.isInteger(state.turn) || state.turn < 1 || state.turn > maxTurns) return false;
  const actorIsValid = validActor(state);
  if (!["playing", "paused"].includes(state.phase ?? "") || !actorIsValid || !state.blocs || !Array.isArray(state.logs)) return false;
  if (!BLOCS.every((bloc) => validActor(state.blocs?.[bloc.id]))) return false;
  if (state.controlledBloc !== null && !BLOC_MAP[state.controlledBloc as BlocId]) return false;
  if (state.viewedBloc !== null && !BLOC_MAP[state.viewedBloc as BlocId]) return false;
  if (typeof state.blocSelectionRequired !== "boolean" || typeof state.switchUsed !== "boolean") return false;
  if (!state.blocSelectionRequired && !state.controlledBloc) return false;
  if (typeof state.rngState !== "number" || !Number.isFinite(state.rngState)) return false;
  if (!PROJECT_MAP[state.selectedProject as ProjectId] || !["earth", "near", "lagrange", "moon"].includes(state.selectedZone ?? "")) return false;
  return true;
}

export function totalStages(state: Pick<ActorState, "projects">): number {
  return PROJECTS.reduce((sum, project) => sum + state.projects[project.id], 0);
}

export function projectCost(state: Pick<ActorState, "projects">, id: ProjectId): number {
  const project = PROJECT_MAP[id];
  const stage = state.projects[id];
  if (stage >= 3) return 0;
  const discount = id === "spacex" || project.zone === "earth" ? 0 : state.projects.spacex * 0.08;
  return round(project.costs[stage] * (1 - discount));
}

export function unlockReasons(state: Pick<ActorState, "projects" | "cooperation"> & { turn: number }, id: ProjectId): string[] {
  const project = PROJECT_MAP[id];
  const reasons: string[] = [];
  if (state.turn < project.unlockTurn) reasons.push(`第 ${project.unlockTurn} 季度开放`);
  if (project.requiredTotal && totalStages(state) < project.requiredTotal) reasons.push(`累计完成 ${project.requiredTotal} 个阶段`);
  if (project.requiredStages) {
    for (const [requiredId, requiredStage] of Object.entries(project.requiredStages)) {
      if (state.projects[requiredId as ProjectId] < (requiredStage ?? 0)) reasons.push(`${PROJECT_MAP[requiredId as ProjectId].shortName}达到 ${requiredStage} 阶段`);
    }
  }
  if (project.minCooperation && state.cooperation < project.minCooperation) reasons.push(`国际合作 ≥ ${project.minCooperation}`);
  return reasons;
}

export function quarterlyForecast(state: ActorState) {
  const policy = POLICIES.find((item) => item.id === state.policy) ?? POLICIES[0];
  const revenue = round(state.economy * 0.22 + policy.revenue);
  const interest = round(state.debt * 0.018);
  const upkeep = round(totalStages(state) * 0.55);
  const research = Math.max(0, 5 + state.projects.ai * 2 + state.projects.ocean + policy.research);
  return { revenue, interest, upkeep, net: revenue - interest - upkeep, research };
}

export class Simulation implements GameController {
  private state = initialState();
  private listeners = new Set<() => void>();
  private muted = false;

  getSnapshot = (): GameSnapshot => this.state;

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  private syncControlled(): void {
    if (this.state.controlledBloc && !this.state.blocSelectionRequired) {
      this.state.blocs[this.state.controlledBloc] = actorSnapshot(this.state);
    }
  }

  private emit(save = true): void {
    this.syncControlled();
    this.state = { ...this.state, blocs: { ...this.state.blocs } };
    for (const listener of this.listeners) listener();
    if (save && (this.state.phase === "playing" || this.state.phase === "paused")) storage.set(SAVE_KEY, this.state);
  }

  private log(text: string, tone: "neutral" | "good" | "warn" = "neutral"): void {
    this.state.logs = [{ turn: this.state.turn, text, tone }, ...this.state.logs].slice(0, 12);
  }

  private random(): number {
    let value = (this.state.rngState += 0x6d2b79f5);
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }

  hasSave = (): boolean => validSave(storage.get<unknown>(SAVE_KEY, null));
  clearSave = (): void => storage.remove(SAVE_KEY);

  startNew = (): void => {
    this.state = initialState();
    this.state.phase = "playing";
    this.log("任期开始：先选择中国、欧盟、美国或俄罗斯。", "neutral");
    this.emit();
  };

  startSecondTerm = (): void => {
    if (this.state.phase !== "victory" || this.state.term !== 1 || !this.state.controlledBloc) return;
    this.syncControlled();
    const controlled = this.state.controlledBloc;
    const inherited = Object.fromEntries(BLOCS.map((bloc): [BlocId, ActorState] => {
      const actor = this.state.blocs[bloc.id];
      return [bloc.id, { ...actorSnapshot(actor), actions: 3, maxActions: 3, currentEvent: null, investedThisTurn: [], policyChanged: false }];
    })) as GameSnapshot["blocs"];
    this.state = {
      ...this.state,
      term: 2,
      lunarScienceEvent: null,
      changeMissionEvent: null,
      second: initialSecondTermState(),
      selectedSecondProject: "ai",
      phase: "playing",
      turn: 1,
      maxTurns: SECOND_TERM_MAX_SETTLEMENTS,
      blocs: inherited,
      controlledBloc: controlled,
      viewedBloc: controlled,
      blocSelectionRequired: false,
      switchUsed: true,
      selectedProject: "ai",
      selectedZone: "earth",
      currentEvent: null,
      endReason: "",
      logs: [{ turn: 1, text: `第二任期开启：${BLOC_MAP[controlled].name}继承第一任期财政、科研、民意与债务数据。`, tone: "good" }],
      notice: "战争阶段开启：2019 年，四集团行政力提升至 3 点。",
      noticeTone: "warn",
    };
    this.loadActor(controlled);
    this.state.actions = 3;
    this.state.maxActions = 3;
    this.emit();
  };

  continueSaved = (): boolean => {
    const saved = storage.get<unknown>(SAVE_KEY, null);
    if (!validSave(saved)) return false;
    this.state = { ...normalizeSave(saved), phase: "playing", viewedBloc: saved.controlledBloc, notice: "已恢复本地任期档案与集团选择。", noticeTone: "neutral" };
    if (this.state.controlledBloc) this.loadActor(this.state.controlledBloc);
    this.emit(false);
    return true;
  };

  private loadActor(id: BlocId): void {
    Object.assign(this.state, actorSnapshot(this.state.blocs[id]));
  }

  private resetTaiwan(): void {
    this.state.second = { ...this.state.second, taiwanFocused: false, taiwanPanel: null, tsmcOpen: false };
  }

  selectSecondProject = (projectId: SecondProjectId): void => {
    if (this.state.term !== 2 || this.state.blocSelectionRequired) return;
    this.resetTaiwan();
    this.state.selectedSecondProject = projectId;
    this.state.selectedZone = "earth";
    this.emit(false);
  };

  focusTaiwan = (panel: "taiwan" | "chip"): void => {
    if (this.state.term !== 2 || this.state.controlledBloc !== "china") return;
    this.state.selectedZone = "earth";
    if (panel === "chip") this.state.selectedSecondProject = "ai";
    this.state.second = { ...this.state.second, taiwanFocused: true, taiwanPanel: panel, tsmcOpen: false };
    this.emit(false);
  };

  closeTaiwan = (): void => {
    if (this.state.term !== 2) return;
    this.resetTaiwan();
    this.emit(false);
  };

  setTsmcOpen = (open: boolean): void => {
    if (this.state.term !== 2 || this.state.controlledBloc !== "china") return;
    this.state.second = { ...this.state.second, tsmcOpen: open, taiwanFocused: open ? true : this.state.second.taiwanFocused };
    this.emit(false);
  };

  toggleChinaBlueprintOverlay = (open?: boolean): void => {
    if (this.state.controlledBloc !== "china" || this.state.blocSelectionRequired) return;
    const next = open === undefined ? !this.state.second.blueprintOverlay : open;
    this.state.second = {
      ...this.state.second,
      blueprintOverlay: next,
      focusedSite: next ? this.state.second.focusedSite : null,
      taiwanFocused: next ? false : this.state.second.taiwanFocused,
      taiwanPanel: next ? null : this.state.second.taiwanPanel,
    };
    if (next) {
      this.state.selectedZone = "earth";
      this.state.viewedBloc = "china";
      this.state.notice = "已开启中国东西区划（1 农业 / 2 科技）与北部湾—渤海海洋基地 3D 战略图层。";
      this.state.noticeTone = "good";
    }
    this.emit(false);
  };

  focusChinaBlueprintSite = (id: ChinaBlueprintId | null): void => {
    if (this.state.controlledBloc !== "china" || this.state.blocSelectionRequired) return;
    if (id && !CHINA_BLUEPRINT_MAP[id]) return;
    this.state.second = {
      ...this.state.second,
      blueprintOverlay: id ? true : this.state.second.blueprintOverlay,
      focusedSite: id,
      taiwanFocused: false,
      taiwanPanel: null,
    };
    if (id) {
      this.state.selectedZone = "earth";
      this.state.viewedBloc = "china";
      this.state.notice = `已聚焦 ${CHINA_BLUEPRINT_MAP[id].name}（${CHINA_BLUEPRINT_MAP[id].region}）。`;
      this.state.noticeTone = "neutral";
    }
    this.emit(false);
  };

  deployChinaBlueprintSite = (id: ChinaBlueprintId): ActionResult => {
    const site = CHINA_BLUEPRINT_MAP[id];
    if (!site) return { ok: false, message: "未找到对应的战略蓝图节点。" };
    if (this.state.controlledBloc !== "china") return { ok: false, message: "该战略区划蓝图仅对中国集团开放。" };
    if (this.state.term !== 2 || this.state.phase !== "playing") {
      return { ok: false, message: "当前为第一任期预览模式；进入第二任期后可正式立项部署。" };
    }
    if (this.state.currentEvent || this.state.second.pendingEvents.length) {
      return { ok: false, message: "请先处理当前大事件。" };
    }
    if (this.state.second.chinaBlueprint.includes(id)) {
      return { ok: false, message: `${site.shortName}已完成立项部署。` };
    }
    if (this.state.actions < site.actionCost) {
      return { ok: false, message: `行政力不足，需要 ${site.actionCost} 点行政力。` };
    }
    if (this.state.treasury < site.treasuryCost) {
      return { ok: false, message: `财政余额不足，需要 ${site.treasuryCost}。` };
    }

    this.state.actions -= site.actionCost;
    this.state.treasury = round(this.state.treasury - site.treasuryCost);
    if (site.effects.research) this.state.research = Math.max(0, round(this.state.research + site.effects.research));
    if (site.effects.approval) this.state.approval = Math.max(0, round(this.state.approval + site.effects.approval));
    if (site.effects.debt) this.state.debt = Math.max(0, round(this.state.debt + site.effects.debt));

    this.state.second = {
      ...this.state.second,
      chinaBlueprint: [...this.state.second.chinaBlueprint, id],
      blueprintOverlay: true,
      focusedSite: id,
    };
    const statusWord = site.stage === "deployable" ? "正式部署落地" : site.stage === "theory_term3" ? "完成理论立项（待第三任期初次装机）" : "完成远景地质论证立项";
    this.log(`中国战略蓝图 · ${site.name}：${statusWord}。`, "good");
    this.state.notice = `${site.shortName}${statusWord}。`;
    this.state.noticeTone = "good";
    this.emit();
    return { ok: true, message: `${site.shortName}${statusWord}！` };
  };

  selectBloc = (blocId: BlocId): void => {
    if (this.state.phase !== "playing") return;
    this.resetTaiwan();
    if (this.state.blocSelectionRequired) {
      this.state.controlledBloc = blocId;
      this.state.viewedBloc = blocId;
      this.state.blocSelectionRequired = false;
      this.state.selectedZone = "earth";
      this.loadActor(blocId);
      this.log(`${BLOC_MAP[blocId].name}政府正式就任，其余三个集团开始 AI 推演。`, "good");
      this.state.notice = `当前控制：${BLOC_MAP[blocId].name}。本任期还可切换一次集团。`;
      this.state.noticeTone = "good";
      this.emit();
      return;
    }
    this.state.viewedBloc = blocId;
    this.state.selectedZone = "earth";
    this.state.notice = `正在查看${BLOC_MAP[blocId].name}的实时公共数据。`;
    this.state.noticeTone = "neutral";
    this.emit(false);
  };

  switchToViewedBloc = (): ActionResult => {
    const target = this.state.viewedBloc;
    if (this.state.term === 2) return { ok: false, message: "第二任期沿用第一任期最终控制的集团，不能再次切换。" };
    if (this.state.blocSelectionRequired || !target) return { ok: false, message: "请先选择要查看的集团。" };
    if (target === this.state.controlledBloc) return { ok: false, message: "你已经在控制这个集团。" };
    if (this.state.switchUsed) return { ok: false, message: "本任期唯一一次集团切换已经使用。" };
    this.syncControlled();
    const previous = this.state.controlledBloc;
    this.state.controlledBloc = target;
    this.state.switchUsed = true;
    this.loadActor(target);
    this.state.selectedZone = "earth";
    this.log(`${previous ? BLOC_MAP[previous].name : "原集团"}转为 AI 推演；玩家接管${BLOC_MAP[target].name}。`, "warn");
    this.state.notice = `已切换至${BLOC_MAP[target].name}，本任期不能再次切换。`;
    this.state.noticeTone = "warn";
    this.emit();
    return { ok: true, message: `现在由你控制${BLOC_MAP[target].name}。` };
  };

  selectProject = (projectId: ProjectId): void => {
    if (this.state.blocSelectionRequired) return;
    this.resetTaiwan();
    this.state.selectedProject = projectId;
    this.state.selectedZone = PROJECT_MAP[projectId].zone;
    this.emit(false);
  };

  selectZone = (zone: Zone): void => {
    if (this.state.blocSelectionRequired) zone = "earth";
    this.resetTaiwan();
    this.state.selectedZone = zone;
    const selected = PROJECT_MAP[this.state.selectedProject];
    if (selected.zone !== zone) {
      const first = PROJECTS.find((project) => project.zone === zone);
      if (first) this.state.selectedProject = first.id;
    }
    this.emit(false);
  };

  invest = (projectId: ProjectId): ActionResult => {
    if (this.state.term === 2) return { ok: false, message: "第二任期请使用年度科技事件与芯片采购选项。" };
    if (this.state.phase !== "playing" || this.state.blocSelectionRequired || !this.state.controlledBloc) return { ok: false, message: "请先选择地缘政治集团。" };
    if (this.state.currentEvent || this.state.lunarScienceEvent || this.state.changeMissionEvent) return { ok: false, message: "请先处理当前议题。" };
    const project = PROJECT_MAP[projectId];
    const stage = this.state.projects[projectId];
    if (stage >= 3) return { ok: false, message: "该计划已全部完成。" };
    const reasons = unlockReasons(this.state, projectId);
    if (reasons.length) return { ok: false, message: reasons[0] };
    if (this.state.actions < 1) return { ok: false, message: "本季度行政力已用尽，请结算季度。" };
    if (this.state.investedThisTurn.includes(projectId)) return { ok: false, message: "同一计划每季度只能拨款一次。" };
    const cost = projectCost(this.state, projectId);
    const research = project.research[stage];
    if (this.state.treasury < cost) return { ok: false, message: `财政余额不足，需要 ${cost}。可通过事件或紧缩政策筹措。` };
    if (this.state.research < research) return { ok: false, message: `科研储备不足，需要 ${research}。` };

    this.state.treasury -= cost;
    this.state.research -= research;
    this.state.actions -= 1;
    this.state.investedThisTurn = [...this.state.investedThisTurn, projectId];
    this.state.projects[projectId] = stage + 1;
    this.applyProjectEffects(this.state, projectId, stage + 1);
    this.log(`${BLOC_MAP[this.state.controlledBloc].name} · ${project.shortName}：${project.stageReports[stage]}`, "good");
    this.state.notice = `${project.stageNames[stage]}已完成；其他集团已同步推演。`;
    this.state.noticeTone = "good";
    const milestone = EVENTS.find((event) => event.requiresProject === projectId && event.requiresStage === stage + 1 && !this.state.seenEvents.includes(event.id));
    if (milestone) this.state.currentEvent = milestone.id;
    this.runAiActions();
    this.checkVictory();
    this.emit();
    return { ok: true, message: `${project.shortName}已推进至第 ${stage + 1} 阶段，AI 集团也已行动。` };
  };

  unlockQuantumComputer = (year: number): ActionResult => {
    if (this.state.term !== 2 || this.state.phase !== "playing") return { ok: false, message: "当前不在第二任期。" };
    if (this.state.currentEvent || this.state.second.pendingEvents.length) return { ok: false, message: "请先确认当前大事件。" };
    if (year !== this.state.second.year || year < 2019 || year > 2026) return { ok: false, message: `只能在对应年份解锁；当前为 ${this.state.second.year} 年。` };
    if (this.state.second.quantumComputers.includes(year)) return { ok: false, message: "本年的量子计算机使用次数已经消耗。" };
    if (this.state.actions < 1) return { ok: false, message: "行政力不足，请完成季度结算。" };
    this.state.actions -= 1;
    this.state.second.quantumComputers = [...this.state.second.quantumComputers, year];
    this.log(`${year} 年量子计算机节点已解锁，累计使用 ${this.state.second.quantumComputers.length}/8 次。`, "good");
    this.state.notice = `${year} 年量子计算机节点已确认，行政力 -1。`;
    this.state.noticeTone = "good";
    this.emit();
    return { ok: true, message: "量子计算机功能已解锁，本年使用次数已消耗。" };
  };

  purchaseChip = (year: number): ActionResult => {
    if (this.state.term !== 2 || this.state.controlledBloc !== "china") return { ok: false, message: "芯片采购推演线仅适用于中国集团。" };
    const deal = CHIP_DEALS[year];
    if (!deal || year !== this.state.second.year) return { ok: false, message: `当前为 ${this.state.second.year} 年，没有这项芯片采购。` };
    if (this.state.currentEvent || this.state.second.pendingEvents.length) return { ok: false, message: "请先确认当前大事件。" };
    if (this.state.second.chipPurchases.includes(year)) return { ok: false, message: "本年芯片选项已经完成。" };
    if (this.state.actions < 1) return { ok: false, message: "行政力不足，请完成季度结算。" };
    this.state.actions -= 1;
    this.state.approval = Math.max(0, this.state.approval + deal.approval);
    this.state.debt = Math.max(0, this.state.debt + deal.debt);
    this.state.research += deal.research;
    this.state.second.chipPurchases = [...this.state.second.chipPurchases, year];
    this.log(`${year} 年：${deal.action}已确认。民意 ${deal.approval >= 0 ? "+" : ""}${deal.approval}%，债务 ${deal.debt >= 0 ? "+" : ""}${deal.debt}，科研 ${deal.research >= 0 ? "+" : ""}${deal.research}。`, "good");
    this.state.notice = `${deal.title}选项已完成；公共支持可超过 100%。`;
    this.state.noticeTone = "good";
    this.emit();
    return { ok: true, message: `${deal.title}采购／预订已完成，数值已结算。` };
  };

  resolveSecondEvent = (choiceId: string): void => {
    if (this.state.term !== 2 || !this.state.second.pendingEvents.length) return;
    const eventId = this.state.second.pendingEvents[0];
    const event = SECOND_EVENTS[eventId];
    if (!event || !event.choices.some((choice) => choice.id === choiceId)) return;
    if (eventId === "trust_jensen") {
      this.state.treasury -= 10;
      this.state.research += 30;
      this.state.approval += 10;
    } else if (eventId.startsWith("quantum_mechanics_")) {
      this.state.second.quantumMechanics = [...new Set([...this.state.second.quantumMechanics, eventId])];
    } else if (eventId.startsWith("algorithm_")) {
      this.state.approval += 5;
      this.state.research += 10;
      this.state.second.algorithmEvents = [...new Set([...this.state.second.algorithmEvents, eventId])];
    } else if (eventId === "nvidia_dispute_2027") {
      if (choiceId === "accept") {
        this.state.treasury -= 50;
        this.state.research += 30;
        this.state.debt = Math.max(0, this.state.debt - 100);
      } else {
        this.state.debt += 50;
      }
    }
    this.state.second.resolvedEvents = [...new Set([...this.state.second.resolvedEvents, eventId])];
    this.state.second.pendingEvents = this.state.second.pendingEvents.slice(1);
    const choice = event.choices.find((item) => item.id === choiceId)!;
    this.log(`${event.kicker}：${choice.label}。`, "good");
    this.state.notice = `${event.title} · 已确认`;
    this.state.noticeTone = "good";
    this.checkEndConditions();
    this.emit();
  };

  private runAiActions(): void {
    const decisions: string[] = [];
    for (const bloc of BLOCS) {
      if (bloc.id === this.state.controlledBloc) continue;
      const actor = this.state.blocs[bloc.id];
      if (actor.currentEvent) this.resolveAiEvent(actor);
      if (!actor.policyChanged && this.random() < 0.35) {
        const policies = POLICIES.filter((policy) => policy.id !== actor.policy);
        actor.policy = policies[Math.floor(this.random() * policies.length)].id;
        actor.policyChanged = true;
      }
      if (actor.actions < 1) continue;
      const candidates = PROJECTS.filter((project) => {
        const stage = actor.projects[project.id];
        if (stage >= 3 || actor.investedThisTurn.includes(project.id)) return false;
        if (unlockReasons({ turn: this.state.turn, projects: actor.projects, cooperation: actor.cooperation }, project.id).length) return false;
        return actor.treasury >= projectCost(actor, project.id) && actor.research >= project.research[stage];
      });
      if (!candidates.length) continue;
      const project = candidates[Math.floor(this.random() * candidates.length)];
      const stage = actor.projects[project.id];
      actor.treasury -= projectCost(actor, project.id);
      actor.research -= project.research[stage];
      actor.actions -= 1;
      actor.investedThisTurn = [...actor.investedThisTurn, project.id];
      actor.projects[project.id] = stage + 1;
      this.applyProjectEffects(actor, project.id, stage + 1);
      const milestone = EVENTS.find((event) => event.requiresProject === project.id && event.requiresStage === stage + 1 && !actor.seenEvents.includes(event.id));
      if (milestone) actor.currentEvent = milestone.id;
      if (actor.currentEvent) this.resolveAiEvent(actor);
      decisions.push(`${bloc.name}推进${project.shortName}`);
    }
    if (decisions.length) this.log(`AI 同步推演：${decisions.join("；")}。`, "neutral");
  }

  private resolveAiEvent(actor: ActorState): void {
    const event = EVENT_MAP[actor.currentEvent ?? ""];
    if (!event) { actor.currentEvent = null; return; }
    const choices = event.choices.filter((choice) => !choice.minCooperation || actor.cooperation >= choice.minCooperation);
    if (!choices.length) return;
    this.applyChoice(actor, choices[Math.floor(this.random() * choices.length)].id);
  }

  private applyProjectEffects(actor: ActorState, id: ProjectId, stage: number): void {
    if (id === "ai") {
      actor.economy += 3 + stage * 2;
      actor.approval = clamp(actor.approval - (stage === 2 ? 3 : 0));
    } else if (id === "ocean") {
      actor.economy += 2 + stage;
      actor.cooperation = clamp(actor.cooperation + 2);
    } else if (id === "spacex") {
      actor.economy += 3;
      actor.cooperation = clamp(actor.cooperation + 2);
    } else if (id === "farside") {
      actor.research += 5;
      actor.cooperation = clamp(actor.cooperation + 2);
    } else if (id === "lagrange") {
      actor.approval = clamp(actor.approval + 5);
      actor.cooperation = clamp(actor.cooperation + 5);
      actor.economy += 4;
    } else if (id === "crew") {
      actor.approval = clamp(actor.approval + 8);
      actor.cooperation = clamp(actor.cooperation + 4);
    }
  }

  private applyChoice(actor: ActorState, choiceId: string): { label: string; result: string; approval?: number } | null {
    const event = EVENT_MAP[actor.currentEvent ?? ""];
    const choice = event?.choices.find((item) => item.id === choiceId);
    if (!event || !choice) return null;
    if (choice.minCooperation && actor.cooperation < choice.minCooperation) return null;
    for (const [key, value] of Object.entries(choice.effects)) actor[key as Metric] += value ?? 0;
    actor.approval = clamp(actor.approval, 0, this.state.term === 2 ? Number.POSITIVE_INFINITY : 100);
    actor.cooperation = clamp(actor.cooperation);
    actor.research = Math.max(0, round(actor.research));
    actor.economy = Math.max(40, round(actor.economy));
    actor.debt = Math.max(0, round(actor.debt));
    actor.treasury = round(actor.treasury);
    actor.seenEvents = [...new Set([...actor.seenEvents, event.id])];
    actor.currentEvent = null;
    return { label: choice.label, result: choice.result, approval: choice.effects.approval };
  }

  setPolicy = (policyId: PolicyId): ActionResult => {
    if (this.state.phase !== "playing" || this.state.currentEvent || this.state.lunarScienceEvent || this.state.changeMissionEvent || this.state.second.pendingEvents.length || this.state.blocSelectionRequired) return { ok: false, message: "请先处理当前议题。" };
    if (this.state.policyChanged) return { ok: false, message: "每季度只能调整一次财政政策。" };
    if (this.state.policy === policyId) return { ok: false, message: "该政策正在执行。" };
    this.state.policy = policyId;
    this.state.policyChanged = true;
    const policy = POLICIES.find((item) => item.id === policyId)!;
    this.log(`${BLOC_MAP[this.state.controlledBloc!].name}财政政策调整为「${policy.name}」。`);
    this.state.notice = `${policy.name}将在下次季度结算生效`;
    this.state.noticeTone = "neutral";
    this.emit();
    return { ok: true, message: `已切换至${policy.name}。` };
  };

  resolveEvent = (choiceId: string): void => {
    const choice = this.applyChoice(this.state, choiceId);
    if (!choice) return;
    this.log(choice.result, choice.approval && choice.approval < 0 ? "warn" : "neutral");
    this.state.notice = choice.label;
    this.state.noticeTone = "neutral";
    this.checkEndConditions();
    this.checkVictory();
    this.emit();
  };

  confirmLunarScienceEvent = (): void => {
    if (this.state.term !== 1 || this.state.phase !== "playing" || !this.state.lunarScienceEvent) return;
    const confirmedId = this.state.lunarScienceEvent;
    this.state.lunarScienceConfirmed = [...new Set([...this.state.lunarScienceConfirmed, confirmedId])];
    this.state.lunarScienceEvent = LUNAR_SCIENCE_SEQUENCE.find((id) => !this.state.lunarScienceConfirmed.includes(id)) ?? null;
    const complete = this.state.lunarScienceEvent === null;
    this.log(complete ? "GLD100 三阶段科学成果档案已全部确认。" : `月球科学成果档案：${confirmedId === "lpsc_2011" ? "LPSC 会议摘要" : "EPSC–DPS 会议报告"}已确认。`, "good");
    this.state.notice = complete ? "GLD100 科学成果链已归档。" : "下一份月球科学成果已送达。";
    this.state.noticeTone = "good";
    this.emit();
  };

  confirmChangeMissionEvent = (): void => {
    if (this.state.term !== 1 || this.state.controlledBloc !== "china" || this.state.phase !== "playing" || !this.state.changeMissionEvent) return;
    const confirmedId = this.state.changeMissionEvent;
    this.state.changeMissionConfirmed = [...new Set([...this.state.changeMissionConfirmed, confirmedId])];
    this.state.changeMissionEvent = confirmedId === "change2_2012" ? "lunar_mapping" : null;
    if (confirmedId === "lunar_mapping") {
      this.state.lunarMapping = { active: true, completed: false, progress: 0 };
      this.state.selectedZone = "moon";
      this.log("嫦娥二号进入近极地轨道，开始双线阵扫描并更新全月地貌。", "good");
      this.state.notice = "月面测绘已启动：嫦娥二号正在绕月扫描。";
    } else {
      this.log(confirmedId === "change1_2007" ? "嫦娥一号探月成果已确认。" : "嫦娥二号 7 米全月影像已确认，等待月貌更新决策。", "good");
      this.state.notice = confirmedId === "change2_2012" ? "是否更新月球地貌绘制？" : "嫦娥一号大事件已归档。";
    }
    this.state.noticeTone = "good";
    this.emit();
  };

  updateLunarMappingProgress = (progress: number): void => {
    if (!this.state.lunarMapping.active || !Number.isFinite(progress)) return;
    const next = Math.max(this.state.lunarMapping.progress, Math.min(1, progress));
    const completed = next >= 1;
    if (!completed && next - this.state.lunarMapping.progress < 0.02) return;
    this.state.lunarMapping = { active: !completed, completed, progress: next };
    if (completed) {
      this.log("嫦娥二号完成全月扫描，新地貌绘制完成，月球自转恢复常速。", "good");
      this.state.notice = "全月地貌更新完成 · 嫦娥二号继续绕月运行";
      this.state.noticeTone = "good";
    }
    this.emit();
  };

  private settleActor(actor: ActorState) {
    const report = quarterlyForecast(actor);
    actor.treasury = round(actor.treasury + report.net);
    actor.research = Math.max(0, round(actor.research + report.research));
    const policy = POLICIES.find((item) => item.id === actor.policy)!;
    actor.approval = clamp(actor.approval + policy.approval + (actor.debt > 170 ? -2 : 0), 0, this.state.term === 2 ? Number.POSITIVE_INFINITY : 100);
    actor.cooperation = clamp(actor.cooperation + policy.cooperation);
    let emergency = 0;
    if (actor.treasury < 0) {
      emergency = -actor.treasury + 8;
      actor.debt += emergency;
      actor.treasury = 0;
      actor.approval = clamp(actor.approval - 6, 0, this.state.term === 2 ? Number.POSITIVE_INFINITY : 100);
    }
    return { report, emergency };
  }

  advanceTurn = (): ActionResult => {
    if (this.state.phase !== "playing" || this.state.blocSelectionRequired) return { ok: false, message: "当前无法结算季度。" };
    if (this.state.currentEvent || this.state.lunarScienceEvent || this.state.changeMissionEvent || this.state.second.pendingEvents.length) return { ok: false, message: "议题尚未表决，不能结算季度。" };
    const previousYear = this.state.second.year;
    const { report, emergency } = this.settleActor(this.state);
    if (emergency) this.log(`财政部被迫发行 ${emergency} 紧急债务，民意下降。`, "warn");
    for (const bloc of BLOCS) if (bloc.id !== this.state.controlledBloc) this.settleActor(this.state.blocs[bloc.id]);
    this.log(`季度结算：收入 ${report.revenue}，利息与维护 ${report.interest + report.upkeep}，科研 +${report.research}。`, report.net >= 0 ? "neutral" : "warn");
    this.state.turn += 1;
    for (const actor of [this.state, ...BLOCS.filter((bloc) => bloc.id !== this.state.controlledBloc).map((bloc) => this.state.blocs[bloc.id])]) {
      actor.actions = actor.maxActions;
      actor.investedThisTurn = [];
      actor.policyChanged = false;
    }
    let message = `已进入第 ${this.state.turn} 季度，四个集团均已完成结算。`;
    if (this.state.term === 2) {
      this.state.second.settlements += 1;
      this.state.second.year = Math.min(2036, SECOND_TERM_START + Math.floor(this.state.second.settlements / SETTLEMENTS_PER_YEAR));
      const yearChanged = this.state.second.year !== previousYear;
      this.state.notice = yearChanged ? `联合政府任期进入 ${this.state.second.year} 年。` : `${this.state.second.year} 年 · 已完成 ${this.state.second.settlements % SETTLEMENTS_PER_YEAR}/10 次季度结算`;
      if (yearChanged) {
        const events = eventsForYear(this.state.second.year, this.state.controlledBloc === "china")
          .filter((id) => !this.state.second.resolvedEvents.includes(id));
        this.state.second.pendingEvents = [...this.state.second.pendingEvents, ...events];
        message = `已进入 ${this.state.second.year} 年，四集团行政力恢复至 3 点。`;
      } else {
        message = `${this.state.second.year} 年季度结算完成，年度进度 ${this.state.second.settlements % SETTLEMENTS_PER_YEAR}/10。`;
      }
    } else {
      this.state.notice = `第 ${this.state.turn} 季度开始`;
    }
    this.state.noticeTone = report.net >= 0 ? "neutral" : "warn";
    this.checkEndConditions();
    if (this.state.phase === "playing" && this.state.term === 1) {
      if (this.state.turn === 4 && this.state.lunarScienceConfirmed.length === 0) {
        this.state.lunarScienceEvent = "lpsc_2011";
        this.log("第三次季度结算完成：三份连续的 GLD100 月球科学成果等待确认。", "good");
      } else if (this.state.controlledBloc === "china" && this.state.turn === 7 && !this.state.changeMissionConfirmed.includes("change1_2007")) {
        this.state.changeMissionEvent = "change1_2007";
        this.log("2013 Q3：嫦娥一号探月成果大事件等待确认。", "good");
      } else if (this.state.controlledBloc === "china" && this.state.turn === 8 && !this.state.changeMissionConfirmed.includes("change2_2012")) {
        this.state.changeMissionEvent = "change2_2012";
        this.log("2013 Q4：嫦娥二号 7 米全月影像成果等待确认。", "good");
      } else if (!this.state.lunarScienceEvent && !this.state.changeMissionEvent) {
        this.scheduleEvent();
      }
    }
    this.emit();
    return { ok: true, message };
  };

  private eventEligible(event: EventDef): boolean {
    if (event.minTurn && this.state.turn < event.minTurn) return false;
    if (event.requiresProject && this.state.projects[event.requiresProject] < (event.requiresStage ?? 1)) return false;
    if (event.once && this.state.seenEvents.includes(event.id)) return false;
    return true;
  }

  private scheduleEvent(): void {
    if (this.state.turn < 2 || (this.state.turn % 2 !== 0 && this.random() > 0.32)) return;
    const eligible = EVENTS.filter((event) => this.eventEligible(event));
    if (!eligible.length) return;
    const fresh = eligible.filter((event) => !this.state.seenEvents.includes(event.id));
    const pool = fresh.length ? fresh : eligible.filter((event) => !event.once);
    if (!pool.length) return;
    this.state.currentEvent = pool[Math.floor(this.random() * pool.length)].id;
  }

  private checkVictory(): void {
    if (this.state.term === 2) return;
    if (this.state.phase !== "playing" || this.state.currentEvent) return;
    if (PROJECTS.every((project) => this.state.projects[project.id] === 3)) {
      this.state.phase = "victory";
      this.state.endReason = `${BLOC_MAP[this.state.controlledBloc!].name}在第 ${this.state.turn} 季度完成全部六项议程，最终民意 ${round(this.state.approval)}，债务 ${round(this.state.debt)}。`;
      this.clearSave();
    }
  }

  private checkEndConditions(): void {
    if (this.state.phase !== "playing") return;
    if (this.state.approval <= 0) {
      this.state.phase = "gameover";
      this.state.endReason = "公众支持归零，联合政府在不信任投票中倒台。";
    } else if (this.state.debt >= 280) {
      this.state.phase = "gameover";
      this.state.endReason = "债务突破警戒线，金融市场拒绝继续为政府融资。";
    } else if (this.state.turn > this.state.maxTurns) {
      if (this.state.term === 2) {
        this.state.phase = "victory";
        this.state.endReason = `${BLOC_MAP[this.state.controlledBloc!].name}完成 2019—2036 年第二任期推演，最终民意 ${round(this.state.approval)}，债务 ${round(this.state.debt)}。`;
        this.clearSave();
        return;
      }
      this.state.phase = "gameover";
      this.state.endReason = "32 个季度已经结束，六项议程未能在任期内全部完成。";
    }
    if (this.state.phase === "gameover") this.clearSave();
  }

  pause = (): void => {
    if (this.state.phase === "playing" && !this.state.blocSelectionRequired && !this.state.lunarScienceEvent && !this.state.changeMissionEvent) { this.state.phase = "paused"; this.emit(); }
  };

  resume = (): void => {
    if (this.state.phase === "paused") { this.state.phase = "playing"; this.emit(); }
  };

  returnToTitle = (): void => {
    if (this.state.phase === "playing" || this.state.phase === "paused") this.emit();
    this.state.phase = "title";
    this.emit(false);
  };

  toggleMute = (): boolean => { this.muted = !this.muted; return this.muted; };
  isMuted = (): boolean => this.muted;
  // Galaxy exploration is a view-only concern owned by OrbitalScene.
  toggleGalaxyMode = (): boolean => false;
  isGalaxyMode = (): boolean => false;
  focusGalaxyCore = (): void => {};
}
