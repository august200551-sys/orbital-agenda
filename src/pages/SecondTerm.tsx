import { useEffect, useState } from "react";
import {
  Atom, BrainCircuit, Check, ChevronRight, Cpu, Factory, FlaskConical,
  GraduationCap, Landmark, Microchip, Orbit, Rocket, Shield, Sparkles, TrainFront, Waves, X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { ChoiceEffectsPills, ProgressRing } from "@/components/TelemetryViz";
import { BlueprintProjectLinks } from "@/components/ChinaBlueprintPanel";
import { CHIP_DEALS, QUANTUM_COMPUTERS, SECOND_EVENTS, SECOND_PROJECTS, SECOND_SECTIONS } from "@/game/second-term";
import { OPTIONAL_ASSETS } from "@/game/optional-assets";
import type { ActionResult, GameController, GameSnapshot, SecondProjectId } from "@/game/types";

const ICONS: Record<SecondProjectId, LucideIcon> = { ai: BrainCircuit, ocean: Waves, welfare: Landmark, spacex: Rocket };
const signed = (value: number) => `${value >= 0 ? "+" : ""}${value}`;
const imageUrl = (name: string) => `${import.meta.env.BASE_URL}images/${name}`;

export function secondTermProgress(state: GameSnapshot): number {
  return state.second.quantumComputers.length + state.second.quantumMechanics.length
    + state.second.chipPurchases.length + state.second.algorithmEvents.length;
}

export function SecondProjectList({ state, controller }: { state: GameSnapshot; controller: GameController }) {
  const progress = secondTermProgress(state);
  const aiProgress = state.second.quantumComputers.length + state.second.quantumMechanics.length
    + state.second.chipPurchases.length + state.second.algorithmEvents.length;

  return (
    <aside className="left-panel panel second-project-list">
      <div className="panel-heading">
        <div>
          <span className="eyebrow-chip warn">第二任期 · 战争阶段</span>
          <strong>科技与公共建设</strong>
        </div>
        <div className="heading-ring-wrap">
          <ProgressRing value={progress} max={21} size={42} strokeWidth={3.5} color="var(--term2-accent)" />
          <b>{progress}<small>/21</small></b>
        </div>
      </div>
      <div className="agenda-progress"><i style={{ width: `${(progress / 21) * 100}%` }} /></div>
      <div className="project-list">
        {SECOND_PROJECTS.map((project) => {
          const Icon = ICONS[project.id];
          const active = state.selectedSecondProject === project.id;
          const badge = project.id === "ai"
            ? `${aiProgress}/21`
            : project.id === "ocean"
              ? "3 项设施"
              : project.id === "welfare"
                ? "3 项工程"
                : "2 条路线";
          return (
            <button
              key={project.id}
              className={`project-item ${active ? "selected" : ""}`}
              onClick={() => controller.selectSecondProject(project.id)}
            >
              <span className="project-icon"><Icon size={18} /></span>
              <span className="project-copy">
                <span className="project-meta-row">
                  <small>{project.code} · 2019—2036</small>
                  <span className={`project-status-pill ${project.id === "ai" ? "ready" : "neutral"}`}>{badge}</span>
                </span>
                <strong>{project.name}</strong>
                <span className="second-project-sub">
                  {project.id === "ai"
                    ? "量子 · 芯片 · 算法"
                    : project.id === "ocean"
                      ? "科研 · 勘探 · 深潜"
                      : project.id === "welfare"
                        ? "铁路 · 教育 · 中科院"
                        : "军用 · 民用"}
                </span>
              </span>
              <ChevronRight size={15} />
            </button>
          );
        })}
      </div>
      <div className="left-footer"><span className="live-dot" />每 10 次季度结算推进 1 年 · 2036 收官</div>
    </aside>
  );
}

function QuantumPanel({ state, controller, onResult }: { state: GameSnapshot; controller: GameController; onResult: (result: ActionResult) => void }) {
  const [mode, setMode] = useState<"mechanics" | "computer">("computer");
  const [year, setYear] = useState(Math.min(2026, Math.max(2019, state.second.year)));
  useEffect(() => { if (state.second.year <= 2026) setYear(state.second.year); }, [state.second.year]);
  const computer = QUANTUM_COMPUTERS[year];
  const unlocked = state.second.quantumComputers.includes(year);
  return (
    <div className="quantum-panel">
      <div className="inner-tabs">
        <button className={mode === "computer" ? "active" : ""} onClick={() => setMode("computer")}>
          <Cpu size={14} />量子计算机
        </button>
        <button className={mode === "mechanics" ? "active" : ""} onClick={() => setMode("mechanics")}>
          <Atom size={14} />量子力学
        </button>
      </div>
      {mode === "mechanics" ? (
        <>
          <div className="mechanics-progress">
            <span>自动大事件进度</span>
            <div>
              {[2022, 2025].map((item) => (
                <i key={item} className={state.second.quantumMechanics.includes(`quantum_mechanics_${item}`) ? "filled" : ""}>
                  {state.second.quantumMechanics.includes(`quantum_mechanics_${item}`) && <Check size={12} />}
                </i>
              ))}
            </div>
            <b>{state.second.quantumMechanics.length}/2</b>
          </div>
          <div className="science-note">不消耗行政力。玩到 2022、2025 年时自动出现介绍，点击“确认大事件”即可完成对应进度格。</div>
          {[
            { year: 2022, title: SECOND_EVENTS.quantum_mechanics_2022.title },
            { year: 2025, title: SECOND_EVENTS.quantum_mechanics_2025.title },
          ].map((item) => (
            <div
              className={`science-milestone ${state.second.quantumMechanics.includes(`quantum_mechanics_${item.year}`) ? "complete" : ""}`}
              key={item.year}
            >
              <span>{item.year}</span>
              <strong>{item.title}</strong>
              <small>{state.second.year >= item.year ? "大事件已到达" : `将于 ${item.year} 年自动解锁`}</small>
            </div>
          ))}
        </>
      ) : (
        <>
          <div className="year-selector">
            {Object.keys(QUANTUM_COMPUTERS).map((item) => {
              const itemYear = Number(item);
              const isCurrent = itemYear === state.second.year;
              const isDone = state.second.quantumComputers.includes(itemYear);
              return (
                <button
                  key={item}
                  className={`${year === itemYear ? "active" : ""} ${isCurrent ? "current-year" : ""} ${isDone ? "is-done" : ""}`}
                  onClick={() => setYear(itemYear)}
                >
                  {item}
                  <i className={isDone ? "done" : ""} />
                </button>
              );
            })}
          </div>
          <div className="computer-usage">
            <span>年度使用量</span>
            <div>{Array.from({ length: 8 }).map((_, index) => <i key={index} className={index < state.second.quantumComputers.length ? "filled" : ""} />)}</div>
            <b>{state.second.quantumComputers.length}/8</b>
          </div>
          <div className="science-article">
            <span>{year} · 量子计算机节点</span>
            <h3>{computer.title}</h3>
            <p>{computer.body}</p>
          </div>
          <button
            className="primary-button invest-button"
            disabled={unlocked || year !== state.second.year || state.actions < 1 || !!state.second.pendingEvents.length}
            onClick={() => onResult(controller.unlockQuantumComputer(year))}
          >
            {unlocked ? "本年度已解锁" : year !== state.second.year ? `仅限 ${year} 年使用` : "消耗 1 点行政力并解锁"}
            <Orbit size={15} />
          </button>
        </>
      )}
    </div>
  );
}

function ChipPurchase({ state, controller, onResult }: { state: GameSnapshot; controller: GameController; onResult: (result: ActionResult) => void }) {
  const year = state.second.year;
  const deal = CHIP_DEALS[year];
  const purchased = state.second.chipPurchases.includes(year);
  if (state.controlledBloc !== "china") return <div className="science-note">台湾与台积电交互为中国集团的第二任期专属推演线。</div>;
  if (!deal) return <div className="science-note">2019—2026 年的芯片采购／预订周期已结束。2027 年后台积电界面使用 NVIDIA 图片。</div>;
  return (
    <div className="chip-purchase">
      <div className="chip-deal-heading">
        <span className="chip-deal-icon"><Microchip size={20} /></span>
        <div>
          <span>{year} · 年度芯片选项</span>
          <strong>{deal.action}</strong>
        </div>
      </div>
      <div className="effect-grid">
        <span className={deal.approval >= 0 ? "positive" : "negative"}>公共支持<strong>{signed(deal.approval)}%</strong></span>
        <span className={deal.debt <= 0 ? "positive" : "negative"}>政府债务<strong>{signed(deal.debt)}</strong></span>
        <span className={deal.research >= 0 ? "positive" : "negative"}>科研储备<strong>{signed(deal.research)}</strong></span>
        <span>行政力<strong>-1</strong></span>
      </div>
      <p>可关闭界面并改用其他行政行动；本年未完成前仍可返回选择。公共支持允许超过 100%。</p>
      <button
        className="primary-button invest-button"
        disabled={purchased || state.actions < 1 || !!state.second.pendingEvents.length}
        onClick={() => onResult(controller.purchaseChip(year))}
      >
        {purchased ? "本年选项已完成" : deal.action}
        <ChevronRight size={15} />
      </button>
    </div>
  );
}

function AiDetail({ state, controller, onResult }: { state: GameSnapshot; controller: GameController; onResult: (result: ActionResult) => void }) {
  const [section, setSection] = useState<"quantum" | "chip" | "algorithm">("quantum");
  const chooseChip = () => { setSection("chip"); if (state.controlledBloc === "china") controller.focusTaiwan("chip"); };
  return (
    <>
      <div className="second-section-tabs">
        <button className={section === "quantum" ? "active" : ""} onClick={() => { setSection("quantum"); controller.closeTaiwan(); }}>量子力学与量子计算机</button>
        <button className={section === "chip" ? "active" : ""} onClick={chooseChip}>芯片科技</button>
        <button className={section === "algorithm" ? "active" : ""} onClick={() => { setSection("algorithm"); controller.closeTaiwan(); }}>AI 大数据推演算法</button>
      </div>
      {section === "quantum" && <QuantumPanel state={state} controller={controller} onResult={onResult} />}
      {section === "chip" && (
        <div className="chip-panel">
          <div className="chip-actions">
            <button className="secondary-button" onClick={() => controller.setTsmcOpen(true)}><Factory size={15} />打开台积电</button>
            <button className="icon-button" aria-label="关闭芯片科技并离开台湾" onClick={() => { setSection("quantum"); controller.closeTaiwan(); }}><X size={15} /></button>
          </div>
          <ChipPurchase state={state} controller={controller} onResult={onResult} />
        </div>
      )}
      {section === "algorithm" && (
        <div className="algorithm-panel">
          <div className="science-note">中国集团限定。事件在 2020、2023、2025 年自动触发，确认后分别获得公共支持 +5% 与科研储备 +10。</div>
          {["algorithm_2020", "algorithm_2023", "algorithm_2025"].map((id) => {
            const event = SECOND_EVENTS[id];
            const done = state.second.algorithmEvents.includes(id);
            return (
              <div className={`science-milestone ${done ? "complete" : ""}`} key={id}>
                <span>{event.kicker.slice(0, 4)}</span>
                <strong>{event.title}</strong>
                <small>{done ? "已确认 · 加成已获得" : "等待年度自动事件"}</small>
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}

export function SecondProjectDetail({
  state,
  controller,
  onResult,
  onOpenBlueprint,
}: {
  state: GameSnapshot;
  controller: GameController;
  onResult: (result: ActionResult) => void;
  onOpenBlueprint?: () => void;
}) {
  const project = SECOND_PROJECTS.find((item) => item.id === state.selectedSecondProject) ?? SECOND_PROJECTS[0];
  const Icon = ICONS[project.id];
  const [section, setSection] = useState(0);
  useEffect(() => setSection(0), [project.id]);
  const sections = project.id === "ai" ? [] : SECOND_SECTIONS[project.id];
  const activeSection = Math.min(section, Math.max(0, sections.length - 1));
  return (
    <aside className="right-panel panel second-term-detail">
      <div className="detail-kicker">
        <span>{project.code} / 第二任期 · {state.second.year}</span>
        <span className="detail-kicker-icon"><Icon size={17} /></span>
      </div>
      <h2>{project.name}</h2>
      <p className="detail-description">{project.description}</p>
      {project.id === "ai" ? (
        <>
          <AiDetail state={state} controller={controller} onResult={onResult} />
          <BlueprintProjectLinks state={state} projectId="ai" controller={controller} onOpenBlueprint={onOpenBlueprint} />
        </>
      ) : (
        <>
          <div className="facility-tabs">
            {sections.map((item, index) => (
              <button key={item.id} className={activeSection === index ? "active" : ""} onClick={() => setSection(index)}>
                {item.name}
              </button>
            ))}
          </div>
          <div className="facility-feature">
            <div className="facility-icon-orb">
              {(() => {
                const FeatureIcon = project.id === "ocean"
                  ? (activeSection === 2 ? Rocket : Waves)
                  : project.id === "welfare"
                    ? (activeSection === 0 ? TrainFront : activeSection === 1 ? GraduationCap : FlaskConical)
                    : activeSection === 0 ? Shield : Rocket;
                return <FeatureIcon size={28} />;
              })()}
            </div>
            <span>{sections[activeSection].name}</span>
            <h3>{sections[activeSection].name}</h3>
            <p>{sections[activeSection].description}</p>
            <small><Sparkles size={11} />功能结构已纳入第二任期 UI · 不消耗行政力</small>
          </div>
          <BlueprintProjectLinks state={state} projectId={project.id} controller={controller} onOpenBlueprint={onOpenBlueprint} />
        </>
      )}
    </aside>
  );
}

export function TaiwanPanel({ state, controller, onResult }: { state: GameSnapshot; controller: GameController; onResult: (result: ActionResult) => void }) {
  const [euv, setEuv] = useState(false);
  return (
    <aside className="right-panel panel second-term-detail taiwan-panel">
      <div className="detail-kicker">
        <span>中国台湾 · 第二任期领土视角</span>
        <button className="icon-button" onClick={controller.closeTaiwan} aria-label="离开台湾"><X size={15} /></button>
      </div>
      <h2>台湾</h2>
      <p className="detail-description">蓝色高光仅在当前台湾视角显示；点击中国或其他视角后恢复集团疆域颜色。</p>
      <div className="taiwan-facilities">
        <button onClick={() => { setEuv(false); controller.setTsmcOpen(true); }}>
          <span className="taiwan-fac-icon"><Factory size={21} /></span>
          <span><strong>台积电</strong><small>先进芯片制造与年度采购选项</small></span>
          <ChevronRight size={16} />
        </button>
        <button className={euv ? "active" : ""} onClick={() => setEuv(!euv)}>
          <span className="taiwan-fac-icon"><Microchip size={21} /></span>
          <span><strong>EUV 极紫外光刻机</strong><small>先进制程关键设备</small></span>
          <ChevronRight size={16} />
        </button>
      </div>
      {euv && <div className="science-note">EUV 极紫外光刻机用于先进芯片制造。此处展示设备功能结构；年度芯片数值结算统一在台积电选项中完成。</div>}
      <ChipPurchase state={state} controller={controller} onResult={onResult} />
    </aside>
  );
}

export function TsmcModal({ state, controller, onResult }: { state: GameSnapshot; controller: GameController; onResult: (result: ActionResult) => void }) {
  if (!state.second.tsmcOpen || state.controlledBloc !== "china") return null;
  const nvidiaEra = state.second.year >= 2027;
  return (
    <div className="modal-backdrop" onClick={() => controller.setTsmcOpen(false)}>
      <section className="tsmc-modal" role="dialog" aria-modal="true" aria-labelledby="tsmc-title" onClick={(event) => event.stopPropagation()}>
        <button className="modal-close icon-button" onClick={() => controller.setTsmcOpen(false)} aria-label="关闭台积电"><X size={18} /></button>
        <div className={`tsmc-photo ${OPTIONAL_ASSETS.tsmcPhotos ? "" : "fallback-emblem"}`}>
          {OPTIONAL_ASSETS.tsmcPhotos
            ? <img src={imageUrl(nvidiaEra ? "nvidia.png" : "jensen-huang.png")} alt={nvidiaEra ? "NVIDIA" : "黄仁勋"} />
            : <div className="tsmc-fallback-orb"><Factory size={48} /></div>}
          <span>{nvidiaEra ? "NVIDIA · 2027 年后" : "英伟达和黄仁勋"}</span>
        </div>
        <div className="tsmc-content">
          <span className="modal-eyebrow">台湾功能结构 / {state.second.year}</span>
          <h2 id="tsmc-title">台积电</h2>
          <p>{nvidiaEra ? "高层变动与两党争议改变了供应格局，原人物展示已替换为 NVIDIA。" : "英伟达和黄仁勋。此处可查看年度先进制程芯片采购或预订选项。"}</p>
          <ChipPurchase state={state} controller={controller} onResult={onResult} />
        </div>
      </section>
    </div>
  );
}

export function SecondEventModal({ state, controller }: { state: GameSnapshot; controller: GameController }) {
  const event = SECOND_EVENTS[state.second.pendingEvents[0] ?? ""];
  if (!event) return null;
  const showPhoto = !!event.image && OPTIONAL_ASSETS.tsmcPhotos;
  return (
    <div className="modal-backdrop event-backdrop">
      <section className={`event-modal second-event-modal ${showPhoto ? "with-photo" : ""}`} role="dialog" aria-modal="true" aria-labelledby="second-event-title">
        <div className="event-visual">
          {showPhoto
            ? <img src={imageUrl(event.image === "jensen" ? "jensen-huang.png" : "nvidia.png")} alt={event.image === "jensen" ? "黄仁勋" : "NVIDIA"} />
            : <div className="event-symbol"><Atom /></div>}
          <span>{event.kicker}</span>
          <small>确认后继续推演</small>
        </div>
        <div className="event-content">
          <span className="modal-eyebrow">第二任期大事件 / {state.second.year}</span>
          <h2 id="second-event-title">{event.title}</h2>
          <p>{event.body}</p>
          <div className="event-choices">
            {event.choices.map((choice, index) => (
              <button key={choice.id} onClick={() => controller.resolveSecondEvent(choice.id)}>
                <i>{String(index + 1).padStart(2, "0")}</i>
                <span>
                  <strong>{choice.label}</strong>
                  <ChoiceEffectsPills detail={choice.detail} />
                </span>
                <ChevronRight size={17} />
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
