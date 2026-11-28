import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import type { CSSProperties } from "react";
import type { LucideIcon } from "lucide-react";
import {
  ArrowRight, BrainCircuit, Check, ChevronRight, CircleHelp, Coins, FastForward,
  FlaskConical, Globe2, Handshake, Heart, Landmark, LockKeyhole, Moon, Orbit,
  Pause, Play, Rocket, RotateCcw, Scale, TrendingDown, TrendingUp,
  Volume2, VolumeX, Waves, X,
} from "lucide-react";
import { startGame, stopGame } from "@/game/boot";
import {
  SecondEventModal, SecondProjectDetail, SecondProjectList, TaiwanPanel, TsmcModal, secondTermProgress,
} from "@/pages/SecondTerm";
import { BLOC_MAP, BLOCS, EVENT_MAP, POLICIES, PROJECTS, PROJECT_MAP, ZONE_NAMES } from "@/game/data";
import { CHANGE_MISSION_EVENTS, CHANGE_MISSION_SEQUENCE } from "@/game/change-mission";
import { LUNAR_SCIENCE_EVENTS, LUNAR_SCIENCE_SEQUENCE } from "@/game/lunar-science";
import { projectCost, quarterlyForecast, totalStages, unlockReasons } from "@/game/simulation";
import type { ActionResult, GameController, GameSnapshot, ProjectId } from "@/game/types";

const PROJECT_ICONS: Record<ProjectId, LucideIcon> = {
  ai: BrainCircuit, ocean: Waves, spacex: Rocket, lagrange: Orbit, farside: Moon, crew: Landmark,
};
const signed = (value: number) => `${value >= 0 ? "+" : ""}${Math.round(value)}`;
const yearOf = (turn: number) => 2012 + Math.floor((turn - 1) / 4);
const quarterOf = (turn: number) => ((turn - 1) % 4) + 1;

function Metric({ icon: Icon, label, value, sub, tone = "" }: { icon: LucideIcon; label: string; value: string; sub?: string; tone?: string }) {
  return <div className={`metric ${tone}`}><Icon size={16} /><div><span>{label}</span><strong>{value}</strong>{sub && <small>{sub}</small>}</div></div>;
}

function TitleScreen({ controller, onHelp }: { controller: GameController; onHelp: () => void }) {
  const hasSave = controller.hasSave();
  return <div className="title-screen">
    <div className="title-topline"><span>ORBITAL MANDATE / 2012</span><button className="icon-button" onClick={onHelp} aria-label="查看玩法"><CircleHelp size={19} /></button></div>
    <div className="title-content">
      <div className="title-eyebrow"><span /> 非战争 · 地球—月球政治策略</div>
      <h1>人类世<span>轨道议程</span></h1>
      <p>你领导的不是一支舰队，而是一个必须向选民、市场与未来负责的联合政府。</p>
      <div className="title-actions">
        <button className="primary-button title-start" onClick={controller.startNew}><Play size={18} fill="currentColor" />开始新一届任期<kbd>SPACE</kbd></button>
        {hasSave && <button className="secondary-button" onClick={controller.continueSaved}><RotateCcw size={17} />继续上次任期</button>}
      </div>
      <div className="title-features"><span>04 个政治集团</span><span>第一任期 · 06 项议程</span><span>第二任期 · 2019—2036</span><span>动态政治事件</span></div>
    </div>
    <div className="title-footer"><span>拖拽旋转视角 · 双指或滚轮缩放</span><span>轨道距离为战略示意，非真实比例</span></div>
  </div>;
}

function BlocSelection({ state, controller }: { state: GameSnapshot; controller: GameController }) {
  return <div className="bloc-selection-backdrop"><section className="bloc-selection" role="dialog" aria-modal="true" aria-labelledby="bloc-selection-title">
    <span className="modal-eyebrow">地球功能结构 / 政府授权</span>
    <h1 id="bloc-selection-title">选择一个地缘政治集团</h1>
    <p>你将只控制所选集团，其余三个集团会在每次成功拨款后同步进行 AI 推演。本任期之后仅可切换一次。</p>
    <div className="bloc-selection-grid">{BLOCS.map((bloc) => {
      const actor = state.blocs[bloc.id];
      return <button key={bloc.id} className="bloc-choice" style={{ "--bloc-color": bloc.color } as CSSProperties} onClick={() => controller.selectBloc(bloc.id)}>
        <span className="bloc-choice-name"><i />{bloc.name}<small>{bloc.englishName}</small></span>
        <span className="bloc-choice-description">{bloc.description}</span>
        <span className="bloc-choice-stats"><span>人口 <b>{actor.population} 亿</b></span><span>财政 <b>{actor.treasury}</b></span><span>债务 <b>{actor.debt}</b></span><span>民意 <b>{actor.approval}%</b></span><span>科研 <b>{actor.research}</b></span></span>
        <span className="bloc-choice-action">以此集团开始任期<ArrowRight size={16} /></span>
      </button>;
    })}</div>
    <small className="bloc-selection-note">人口数量在本阶段保持不变 · 选择立即写入本地存档</small>
  </section></div>;
}

function BlocPanel({ state, controller, onClose, onResult }: { state: GameSnapshot; controller: GameController; onClose: () => void; onResult: (result: ActionResult) => void }) {
  const viewed = state.viewedBloc ?? state.controlledBloc;
  if (!viewed) return null;
  const bloc = BLOC_MAP[viewed];
  const actor = state.blocs[viewed];
  const controlled = viewed === state.controlledBloc;
  return <aside className="bloc-panel panel">
    <div className="bloc-panel-heading"><div><span>地球功能结构</span><strong>地缘政治集团</strong></div><button className="icon-button" onClick={onClose} aria-label="关闭集团数据"><X size={16} /></button></div>
    <div className="bloc-tabs">{BLOCS.map((item) => <button key={item.id} className={`${item.id === viewed ? "active" : ""} ${item.id === state.controlledBloc ? "controlled" : ""}`} onClick={() => controller.selectBloc(item.id)}><i style={{ background: item.color }} />{item.name}<small>{item.id === state.controlledBloc ? "控制" : "AI"}</small></button>)}</div>
    <div className="bloc-public-data">
      <div className="bloc-data-title"><span style={{ color: bloc.color }}>{bloc.name}</span><small>{controlled ? "玩家实时数据" : "AI 推演 · 实时公共数据"}</small></div>
      <div className="bloc-data-grid"><span>人口数量<strong>{actor.population} 亿</strong></span><span>财政余额<strong>{Math.round(actor.treasury)}</strong></span><span>政府债务<strong>{Math.round(actor.debt)}</strong></span><span>公众支持<strong>{Math.round(actor.approval)}%</strong></span><span>科研储备<strong>{Math.round(actor.research)}</strong></span></div>
      <div className="bloc-progress"><span>{state.term === 1 ? "六项议程进度" : "第二任期科技进度"}</span><b>{state.term === 1 ? `${totalStages(actor)} / 18` : viewed === state.controlledBloc ? `${secondTermProgress(state)} / 21` : "AI 推演"}</b><i><em style={{ width: `${state.term === 1 ? totalStages(actor) / 18 * 100 : viewed === state.controlledBloc ? secondTermProgress(state) / 21 * 100 : 0}%` }} /></i></div>
      {controlled ? <div className="bloc-control-status"><span className="live-dot" />当前由你控制 · 人口不随推演变化</div> : state.term === 2 ? <div className="bloc-control-status muted">仅可查看公共数据 · 第二任期集团已锁定</div> : !state.switchUsed ? <button className="primary-button bloc-switch-button" onClick={() => { const result = controller.switchToViewedBloc(); onResult(result); }}>是否切换{bloc.name}<ArrowRight size={15} /></button> : <div className="bloc-control-status muted">仅可查看公共数据 · 本任期切换权已使用</div>}
    </div>
  </aside>;
}

function ZoneStructure({ state, controller, onOpenBlocs }: { state: GameSnapshot; controller: GameController; onOpenBlocs: () => void }) {
  const zone = state.selectedZone;
  if (zone === "earth") return <div className="zone-structure"><span>地球功能结构</span><div><button onClick={onOpenBlocs}>政治集团</button><button className={state.selectedProject === "ai" ? "active" : ""} onClick={() => controller.selectProject("ai")}>AI 发展</button><button className={state.selectedProject === "ocean" ? "active" : ""} onClick={() => controller.selectProject("ocean")}>海洋探索</button></div></div>;
  if (zone === "moon") return <div className="zone-structure"><span>月球功能结构</span><div><button className={state.selectedProject === "farside" ? "active" : ""} onClick={() => controller.selectProject("farside")}>远地点勘探</button><button className={state.selectedProject === "crew" ? "active" : ""} onClick={() => controller.selectProject("crew")}>载人登月</button></div></div>;
  const projectId = zone === "lagrange" ? "lagrange" : "spacex";
  const project = PROJECT_MAP[projectId];
  return <div className="zone-structure"><span>{zone === "lagrange" ? "L1 移民局功能结构" : "近地运输功能结构"}</span><div className="structure-stages">{project.stageNames.map((name, index) => <button key={name} className={state.projects[projectId] > index ? "complete" : ""} onClick={() => controller.selectProject(projectId)}><i>{index + 1}</i>{name}</button>)}</div></div>;
}

function ProjectList({ state, controller }: { state: GameSnapshot; controller: GameController }) {
  return <aside className="left-panel panel">
    <div className="panel-heading"><div><span>国家议程</span><strong>从地球到月球</strong></div><b>{totalStages(state)}<small>/18</small></b></div>
    <div className="agenda-progress"><i style={{ width: `${totalStages(state) / 18 * 100}%` }} /></div>
    <div className="project-list">
      {PROJECTS.map((project) => {
        const stage = state.projects[project.id];
        const locked = unlockReasons(state, project.id).length > 0;
        const Icon = PROJECT_ICONS[project.id];
        return <button key={project.id} className={`project-item ${state.selectedProject === project.id ? "selected" : ""} ${locked ? "locked" : ""} ${stage === 3 ? "complete" : ""}`} onClick={() => controller.selectProject(project.id)}>
          <span className="project-icon"><Icon size={18} /></span>
          <span className="project-copy"><small>{project.code} · {ZONE_NAMES[project.zone]}</small><strong>{project.shortName}</strong><span className="stage-pips">{[0, 1, 2].map((i) => <i key={i} className={i < stage ? "filled" : ""} />)}</span></span>
          {stage === 3 ? <Check size={16} /> : locked ? <LockKeyhole size={14} /> : <ChevronRight size={15} />}
        </button>;
      })}
    </div>
    <div className="left-footer"><span className="live-dot" />所有计划均受季度财政约束</div>
  </aside>;
}

function ProjectDetail({ state, controller, onResult, onOpenBlocs }: { state: GameSnapshot; controller: GameController; onResult: (result: ActionResult) => void; onOpenBlocs: () => void }) {
  const project = PROJECT_MAP[state.selectedProject];
  const stage = state.projects[project.id];
  const reasons = unlockReasons(state, project.id);
  const forecast = quarterlyForecast(state);
  const Icon = PROJECT_ICONS[project.id];
  const complete = stage === 3;
  const invested = state.investedThisTurn.includes(project.id);
  return <aside className="right-panel panel">
    <ZoneStructure state={state} controller={controller} onOpenBlocs={onOpenBlocs} />
    <div className="detail-kicker"><span>{project.code} / {ZONE_NAMES[project.zone]}</span><Icon size={18} /></div>
    <h2>{project.name}</h2>
    <p className="detail-description">{project.description}</p>
    <div className="detail-stage"><span>当前阶段</span><strong>{stage === 0 ? "等待立项" : project.stageNames[stage - 1]}</strong><small>{stage}/3</small></div>
    {!complete && <div className="next-stage">
      <span>下一阶段 · {project.stageNames[stage]}</span>
      <p>{project.stageReports[stage]}</p>
      <div className="cost-row"><span><Coins size={14} />财政 <b>{projectCost(state, project.id)}</b></span><span><FlaskConical size={14} />科研 <b>{project.research[stage]}</b></span><span><Orbit size={14} />行政 <b>1</b></span></div>
      {reasons.length > 0 && <div className="unlock-box"><LockKeyhole size={14} /><div>{reasons.map((reason) => <span key={reason}>{reason}</span>)}</div></div>}
      <button className="primary-button invest-button" disabled={reasons.length > 0 || invested || state.actions < 1 || !!state.currentEvent || !!state.lunarScienceEvent || !!state.changeMissionEvent} onClick={() => onResult(controller.invest(project.id))}>
        {invested ? "本季度已拨款" : complete ? "计划已完成" : "批准阶段拨款"}<ArrowRight size={16} />
      </button>
    </div>}
    {complete && <div className="complete-banner"><Check size={18} /><div><strong>{project.milestone}</strong><span>全部三个阶段已完成</span></div></div>}
    <div className={`fiscal-card ${forecast.net < 0 ? "negative" : ""}`}>
      <div><span>季度财政展望</span>{forecast.net >= 0 ? <TrendingUp size={16} /> : <TrendingDown size={16} />}</div>
      <strong>{signed(forecast.net)}</strong>
      <p>收入 {forecast.revenue} · 利息 {forecast.interest} · 维护 {forecast.upkeep}</p>
    </div>
    <div className="mini-log"><span>最新政务</span>{state.logs.slice(0, 2).map((log, i) => <p key={`${log.turn}-${i}`} className={log.tone}><small>Q{log.turn}</small>{log.text}</p>)}</div>
  </aside>;
}

function EventModal({ state, controller }: { state: GameSnapshot; controller: GameController }) {
  const event = EVENT_MAP[state.currentEvent ?? ""];
  if (!event) return null;
  return <div className="modal-backdrop event-backdrop"><section className="event-modal" role="dialog" aria-modal="true" aria-labelledby="event-title">
    <div className="event-visual"><span>{event.kicker}</span><div className="event-symbol">{event.zone === "earth" ? <Globe2 /> : event.zone === "moon" ? <Moon /> : event.zone === "near" ? <Rocket /> : <Orbit />}</div><small>需要政府表决</small></div>
    <div className="event-content"><span className="modal-eyebrow">紧急议程 / 第 {state.turn} 季度</span><h2 id="event-title">{event.title}</h2><p>{event.body}</p>
      <div className="event-choices">{event.choices.map((choice, index) => {
        const disabled = !!choice.minCooperation && state.cooperation < choice.minCooperation;
        return <button key={choice.id} disabled={disabled} onClick={() => controller.resolveEvent(choice.id)}><i>{String(index + 1).padStart(2, "0")}</i><span><strong>{choice.label}</strong><small>{choice.detail}</small></span><ArrowRight size={17} /></button>;
      })}</div>
    </div>
  </section></div>;
}

function LunarScienceModal({ state, controller }: { state: GameSnapshot; controller: GameController }) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const eventId = state.lunarScienceEvent;
  useEffect(() => { if (eventId) confirmRef.current?.focus(); }, [eventId]);
  if (state.term !== 1 || !eventId) return null;
  const event = LUNAR_SCIENCE_EVENTS[eventId];
  const step = LUNAR_SCIENCE_SEQUENCE.indexOf(eventId) + 1;
  return <div className="modal-backdrop lunar-science-backdrop">
    <section className="lunar-science-modal" role="dialog" aria-modal="true" aria-labelledby="lunar-science-title" aria-describedby="lunar-science-body">
      <aside className={`lunar-science-visual ${event.image ? "has-image" : ""}`}>
        <span>月球科学档案</span>
        {event.image ? <img className="lunar-science-map" src={event.image} alt="GLD100 月球高程与地形图" /> : <div className="lunar-science-orbit"><Moon size={38} /></div>}
        <div className="lunar-science-sequence" aria-label={`三份成果中的第 ${step} 份`}>
          {LUNAR_SCIENCE_SEQUENCE.map((id, index) => <i key={id} className={index < step ? "active" : ""}>{String(index + 1).padStart(2, "0")}</i>)}
        </div>
        <small>2011—2012 · GLD100</small>
      </aside>
      <div className="lunar-science-content">
        <div className="lunar-science-heading"><span className="modal-eyebrow">第一任期 / 2012 · 第三次季度结算</span><b>{String(step).padStart(2, "0")} / 03</b></div>
        <h2 id="lunar-science-title">{event.title}</h2>
        <p id="lunar-science-body" className="lunar-science-body">{event.body}</p>
        {event.achievements && <ol className="lunar-science-achievements">{event.achievements.map((item) => <li key={item}>{item}</li>)}</ol>}
        <div className="lunar-science-reference"><span>参考文献 · Harvard</span><p>{event.reference}<a href={event.url} target="_blank" rel="noopener noreferrer">{event.linkLabel}</a></p></div>
        <button ref={confirmRef} className="lunar-science-confirm" onClick={controller.confirmLunarScienceEvent}>确认大事件<ArrowRight size={17} /></button>
        <small className="lunar-science-required">需按顺序确认全部成果 · 进度自动保存</small>
      </div>
    </section>
  </div>;
}

function ChangeMissionModal({ state, controller }: { state: GameSnapshot; controller: GameController }) {
  const confirmRef = useRef<HTMLButtonElement>(null);
  const eventId = state.changeMissionEvent;
  useEffect(() => { if (eventId) confirmRef.current?.focus(); }, [eventId]);
  if (state.term !== 1 || state.controlledBloc !== "china" || !eventId) return null;
  const event = CHANGE_MISSION_EVENTS[eventId];
  const step = CHANGE_MISSION_SEQUENCE.indexOf(eventId) + 1;
  return <div className="modal-backdrop lunar-science-backdrop change-mission-backdrop">
    <section className="lunar-science-modal change-mission-modal" role="dialog" aria-modal="true" aria-labelledby="change-mission-title" aria-describedby="change-mission-body">
      <aside className={`lunar-science-visual ${event.image ? "has-image" : ""} change-mission-visual`}>
        <span>中国探月工程</span>
        {event.image ? <img className="lunar-science-map change-mission-image" src={event.image} alt={event.imageAlt} /> : <div className="lunar-science-orbit"><Moon size={38} /></div>}
        <div className="lunar-science-sequence" aria-label={`三份成果中的第 ${step} 份`}>
          {CHANGE_MISSION_SEQUENCE.map((id, index) => <i key={id} className={index < step ? "active" : ""}>{String(index + 1).padStart(2, "0")}</i>)}
        </div>
        <small>CHANG'E · LUNAR MAPPING</small>
      </aside>
      <div className="lunar-science-content">
        <div className="lunar-science-heading"><span className="modal-eyebrow">第一任期 / {event.quarter} · 中国集团</span><b>{String(step).padStart(2, "0")} / 03</b></div>
        <h2 id="change-mission-title">{event.title}</h2>
        <p id="change-mission-body" className="lunar-science-body">{event.body}</p>
        <div className="lunar-science-reference"><span>{event.referenceLabel}</span><p>{event.reference}<a href={event.url} target="_blank" rel="noopener noreferrer">{event.url}</a>{event.accessed && ` ${event.accessed}`}</p></div>
        <button ref={confirmRef} className="lunar-science-confirm" onClick={controller.confirmChangeMissionEvent}>确认大事件<ArrowRight size={17} /></button>
        <small className="lunar-science-required">确认后{eventId === "change2_2012" ? "进入月貌更新决策" : eventId === "lunar_mapping" ? "启动嫦娥二号绕月测绘" : "关闭事件"} · 进度自动保存</small>
      </div>
    </section>
  </div>;
}

function PolicyModal({ state, controller, onClose, onResult }: { state: GameSnapshot; controller: GameController; onClose: () => void; onResult: (result: ActionResult) => void }) {
  return <div className="modal-backdrop" onClick={onClose}><section className="policy-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
    <button className="modal-close icon-button" onClick={onClose} aria-label="关闭"><X size={18} /></button>
    <span className="modal-eyebrow">财政政策 / 每季可调整一次</span><h2>选择本季度的预算路线</h2><p>政策效果在每次季度结算时生效，并会持续到你再次调整。</p>
    <div className="policy-grid">{POLICIES.map((policy) => <button key={policy.id} className={`${state.policy === policy.id ? "active" : ""}`} disabled={state.policyChanged && state.policy !== policy.id} onClick={() => { const result = controller.setPolicy(policy.id); onResult(result); if (result.ok) onClose(); }}>
      <span>{policy.tag}{state.policy === policy.id && <b>执行中</b>}</span><strong>{policy.name}</strong><p>{policy.description}</p><ArrowRight size={16} />
    </button>)}</div>
  </section></div>;
}

function HelpModal({ onClose }: { onClose: () => void }) {
  return <div className="modal-backdrop" onClick={onClose}><section className="help-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
    <button className="modal-close icon-button" onClick={onClose} aria-label="关闭"><X size={18} /></button>
    <span className="modal-eyebrow">新任政府简报</span><h2>两个任期，两种国家议程</h2>
    <div className="help-steps"><div><b>01</b><span><strong>选择政治集团</strong><p>中国、欧盟、美国、俄罗斯拥有独立数据。其余集团由 AI 决策；查看他国领土可获得实时公共数据，本任期只能接管另一个集团一次。</p></span></div><div><b>02</b><span><strong>第一任期 · 非战争阶段</strong><p>从 2012 年开始，每季有 2 点行政力。在 32 个季度内完成六项议程；每次成功拨款都会触发其他集团同步行动，同一计划每季只能推进一次。</p></span></div><div><b>03</b><span><strong>管理政治代价</strong><p>事件没有纯粹的最优解。民意归零或债务达到 280 会立即结束任期；人口在当前阶段保持不变。</p></span></div><div><b>04</b><span><strong>第二任期 · 战争阶段</strong><p>第一任期胜利后可主动开启。从 2019 年继承最终控制集团的财政、科研、民意和债务，行政力变为 3 点且集团锁定；每 10 次季度结算推进 1 年，至 2036 年结束。</p></span></div><div><b>05</b><span><strong>年度科技与台湾推演</strong><p>第二任期只保留 AI 发展、海洋探索、民生建设和复用航天。量子计算机及芯片选项每年各使用 1 点行政力；大事件必须先确认。中国集团可点击台湾查看台积电与 EUV，公共支持允许超过 100%。</p></span></div></div>
    <div className="controls-grid"><span><kbd>拖拽</kbd>旋转视角</span><span><kbd>双指 / 滚轮</kbd>缩放</span><span><kbd>P / ESC</kbd>暂停</span><span><kbd>M</kbd>静音</span></div>
    <button className="primary-button" onClick={onClose}>明白了<Check size={16} /></button>
  </section></div>;
}

function EndScreen({ state, controller }: { state: GameSnapshot; controller: GameController }) {
  const victory = state.phase === "victory";
  const firstVictory = victory && state.term === 1;
  const score = Math.max(0, Math.round(1300 - state.turn * 12 - state.debt + state.approval * 4 + state.cooperation * 2));
  return <div className={`end-screen ${victory ? "victory" : "defeat"}`}><div className="end-card">
    <span className="modal-eyebrow">{victory ? state.term === 1 ? "历史评估 / 第一任期议程完成" : "历史评估 / 第二任期完成" : "任期终止 / 政府危机"}</span>
    <div className="end-icon">{victory ? <Landmark /> : <Scale />}</div><h1>{victory ? "人类的下一步，被您变成了现在。" : "议程止于现实。"}</h1>
    <p>{state.endReason}</p>
    <div className="end-stats"><div><span>{state.term === 1 ? "完成阶段" : "年度推演"}</span><strong>{state.term === 1 ? `${totalStages(state)} / 18` : `${state.second.year} 年`}</strong></div><div><span>最终民意</span><strong>{Math.round(state.approval)}%</strong></div><div><span>历史评分</span><strong>{score}</strong></div></div>
    {firstVictory ? <><button className="primary-button" onClick={controller.startSecondTerm}><ArrowRight size={17} />开启第二任期<kbd>SPACE</kbd></button><button className="text-button" onClick={controller.startNew}><RotateCcw size={15} />重新第一任期</button></> : <><button className="primary-button" onClick={controller.startNew}><RotateCcw size={17} />开始新任期<kbd>SPACE</kbd></button><button className="text-button" onClick={controller.returnToTitle}>返回标题</button></>}
  </div></div>;
}

function GameInterface({ controller }: { controller: GameController }) {
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  const [policyOpen, setPolicyOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [blocPanelOpen, setBlocPanelOpen] = useState(false);
  const [muted, setMuted] = useState(controller.isMuted());
  const [toast, setToast] = useState("");
  useEffect(() => { if (!toast) return; const timer = window.setTimeout(() => setToast(""), 2600); return () => window.clearTimeout(timer); }, [toast]);
  useEffect(() => {
    if (state.second.taiwanPanel) { setBlocPanelOpen(false); return; }
    if (state.selectedZone === "earth" && state.viewedBloc && !state.blocSelectionRequired) setBlocPanelOpen(true);
    if (state.selectedZone !== "earth") setBlocPanelOpen(false);
  }, [state.selectedZone, state.viewedBloc, state.blocSelectionRequired, state.second.taiwanPanel]);
  const onResult = (result: ActionResult) => setToast(result.message);
  const forecast = quarterlyForecast(state);
  const policy = POLICIES.find((p) => p.id === state.policy)!;
  const controlledBloc = state.controlledBloc ? BLOC_MAP[state.controlledBloc] : null;

  if (state.phase === "title") return <>{!helpOpen && <TitleScreen controller={controller} onHelp={() => setHelpOpen(true)} />}{helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}</>;
  if (state.blocSelectionRequired && (state.phase === "playing" || state.phase === "paused")) return <BlocSelection state={state} controller={controller} />;
  if (state.phase === "victory" || state.phase === "gameover") return <EndScreen state={state} controller={controller} />;

  return <div className="hud">
    <header className="top-bar">
      <div className="brand"><span className="brand-mark"><Globe2 size={21} /></span><div><strong>{controlledBloc?.name ?? "人类世"}</strong><small>{controlledBloc ? "当前控制集团" : "轨道议程"}</small></div></div>
      <div className="metrics">
        <Metric icon={Coins} label="财政余额" value={Math.round(state.treasury).toString()} sub={`季均 ${signed(forecast.net)}`} tone={forecast.net < 0 ? "danger" : ""} />
        <Metric icon={FlaskConical} label="科研储备" value={Math.round(state.research).toString()} sub={`季增 +${forecast.research}`} />
        <Metric icon={Heart} label="公众支持" value={`${Math.round(state.approval)}%`} tone={state.approval < 25 ? "danger" : ""} />
        <Metric icon={Handshake} label="国际合作" value={`${Math.round(state.cooperation)}%`} />
        <Metric icon={Scale} label="政府债务" value={Math.round(state.debt).toString()} sub="上限 280" tone={state.debt > 190 ? "danger" : ""} />
      </div>
      <div className="top-actions"><button className="icon-button" onClick={() => { setMuted(controller.toggleMute()); }} aria-label={muted ? "取消静音" : "静音"}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button><button className="icon-button" onClick={() => setHelpOpen(true)} aria-label="帮助"><CircleHelp size={18} /></button><button className="icon-button" onClick={controller.pause} aria-label="暂停"><Pause size={18} /></button></div>
    </header>
    {state.term === 1 ? <ProjectList state={state} controller={{ ...controller, selectProject: (id) => { setBlocPanelOpen(false); controller.selectProject(id); } }} /> : <SecondProjectList state={state} controller={{ ...controller, selectSecondProject: (id) => { setBlocPanelOpen(false); controller.selectSecondProject(id); } }} />}
    {blocPanelOpen && state.selectedZone === "earth" && <BlocPanel state={state} controller={controller} onClose={() => setBlocPanelOpen(false)} onResult={onResult} />}
    {state.term === 1 ? <ProjectDetail state={state} controller={{ ...controller, selectProject: (id) => { setBlocPanelOpen(false); controller.selectProject(id); } }} onResult={onResult} onOpenBlocs={() => { if (state.controlledBloc && !state.viewedBloc) controller.selectBloc(state.controlledBloc); setBlocPanelOpen(true); }} /> : state.second.taiwanPanel === "taiwan" ? <TaiwanPanel state={state} controller={controller} onResult={onResult} /> : <SecondProjectDetail state={state} controller={controller} onResult={onResult} />}
    <div className="view-hint"><span className="live-dot" />拖拽旋转 · 滚轮缩放 · 点击天体聚焦</div>
    <footer className="bottom-bar panel">
      <div className="turn-block"><small>联合政府任期 · {state.term === 1 ? "非战争阶段" : "战争阶段"}</small><strong>{state.term === 1 ? yearOf(state.turn) : state.second.year} <span>{state.term === 1 ? `Q${quarterOf(state.turn)}` : `${state.second.settlements % 10 + 1}/10`}</span></strong><div className="turn-track"><i style={{ width: `${Math.min(100, (state.term === 1 ? state.turn : state.second.settlements) / state.maxTurns * 100)}%` }} /></div></div>
      <div className="action-block"><small>行政力</small><div>{Array.from({ length: state.maxActions }).map((_, i) => <i key={i} className={i < state.actions ? "active" : ""}><Orbit size={15} /></i>)}</div><span>{state.actions} / {state.maxActions}</span></div>
      <button className="policy-button" onClick={() => setPolicyOpen(true)} disabled={!!state.currentEvent || !!state.lunarScienceEvent || !!state.changeMissionEvent || !!state.second.pendingEvents.length}><Scale size={18} /><span><small>财政政策</small><strong>{policy.name}</strong></span><ChevronRight size={15} /></button>
      <button className="primary-button advance-button" disabled={!!state.currentEvent || !!state.lunarScienceEvent || !!state.changeMissionEvent || !!state.second.pendingEvents.length} onClick={() => onResult(controller.advanceTurn())}><FastForward size={18} />结算季度<span>{state.term === 1 ? `Q${state.turn}` : `${state.second.year} · ${state.second.settlements % 10 + 1}/10`}</span></button>
    </footer>
    <div className="scene-caption">EARTH—MOON STRATEGIC VIEW <span>·</span> 非真实比例</div>
    {state.notice && !state.currentEvent && !state.lunarScienceEvent && !state.changeMissionEvent && !state.second.pendingEvents.length && <div className={`state-notice ${state.noticeTone}`}>{state.notice}</div>}
    {toast && <div className="toast">{toast}</div>}
    <EventModal state={state} controller={controller} />
    <LunarScienceModal state={state} controller={controller} />
    <ChangeMissionModal state={state} controller={controller} />
    <SecondEventModal state={state} controller={controller} />
    <TsmcModal state={state} controller={controller} onResult={onResult} />
    {policyOpen && <PolicyModal state={state} controller={controller} onClose={() => setPolicyOpen(false)} onResult={onResult} />}
    {helpOpen && <HelpModal onClose={() => setHelpOpen(false)} />}
    {state.phase === "paused" && !helpOpen && <div className="modal-backdrop"><section className="pause-card"><span className="modal-eyebrow">政府休会</span><h2>游戏已暂停</h2><p>任期档案已自动保存在此设备。</p><button className="primary-button" onClick={controller.resume}><Play size={17} />继续任期<kbd>ESC</kbd></button><button className="secondary-button" onClick={() => setHelpOpen(true)}><CircleHelp size={17} />查看玩法</button><button className="secondary-button" onClick={controller.startNew}><RotateCcw size={17} />重新开始</button><button className="text-button" onClick={controller.returnToTitle}>保存并返回标题</button></section></div>}
  </div>;
}

export default function Home() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [controller, setController] = useState<GameController | null>(null);
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const game = startGame(canvas);
    setController(game);
    return () => { stopGame(); setController(null); };
  }, []);
  return <main id="game-root"><canvas id="game-canvas" ref={canvasRef} aria-label="地球与月球三维战略场景" /><div id="ui-overlay">{controller && <GameInterface controller={controller} />}</div></main>;
}
