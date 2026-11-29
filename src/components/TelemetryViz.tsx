import { Activity, BarChart3, Check, Globe2, ScrollText, TrendingDown, TrendingUp, X } from "lucide-react";
import { BLOC_MAP, BLOCS, PROJECTS } from "@/game/data";
import { totalStages } from "@/game/simulation";
import type { BlocId, GameSnapshot } from "@/game/types";

export interface TelemetryPoint {
  key: string;
  label: string;
  treasury: number;
  research: number;
  approval: number;
  cooperation: number;
  debt: number;
}

export interface EffectPill {
  text: string;
  tone: "positive" | "negative" | "neutral";
}

export function buildTelemetryPoint(state: GameSnapshot): TelemetryPoint {
  const key = state.term === 1 ? `1-${state.turn}` : `2-${state.second.settlements}`;
  const label = state.term === 1 ? `Q${state.turn}` : `${state.second.year}.${(state.second.settlements % 10) + 1}`;
  return {
    key,
    label,
    treasury: Math.round(state.treasury),
    research: Math.round(state.research),
    approval: Math.round(state.approval),
    cooperation: Math.round(state.cooperation),
    debt: Math.round(state.debt),
  };
}

export function appendTelemetryHistory(history: TelemetryPoint[], next: TelemetryPoint, maxPoints = 24): TelemetryPoint[] {
  if (history.length === 0) return [next];
  const last = history[history.length - 1];
  if (last.key === next.key) {
    const updated = history.slice(0, -1);
    updated.push(next);
    return updated;
  }
  const merged = [...history, next];
  return merged.length > maxPoints ? merged.slice(merged.length - maxPoints) : merged;
}

export function parseChoiceEffects(detail: string): EffectPill[] {
  return detail
    .split(/[·・]/)
    .map((segment) => segment.trim())
    .filter(Boolean)
    .map((text) => {
      const isDebt = text.includes("债务");
      const hasPlus = text.includes("+");
      const hasMinus = /[-−]/.test(text);
      if (hasPlus && !hasMinus) {
        return { text, tone: isDebt ? "negative" : "positive" };
      }
      if (hasMinus && !hasPlus) {
        return { text, tone: isDebt ? "positive" : "negative" };
      }
      return { text, tone: "neutral" };
    });
}

export function ChoiceEffectsPills({ detail }: { detail: string }) {
  const pills = parseChoiceEffects(detail);
  return (
    <span className="effect-pills">
      {pills.map((pill, index) => (
        <span key={`${pill.text}-${index}`} className={`effect-pill ${pill.tone}`}>
          {pill.text}
        </span>
      ))}
    </span>
  );
}

export function ProgressRing({
  value,
  max,
  size = 44,
  strokeWidth = 3.5,
  color = "var(--accent)",
}: {
  value: number;
  max: number;
  size?: number;
  strokeWidth?: number;
  color?: string;
}) {
  const ratio = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - ratio);
  return (
    <svg className="progress-ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle
        className="progress-ring-track"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        strokeWidth={strokeWidth}
      />
      <circle
        className="progress-ring-fill"
        cx={size / 2}
        cy={size / 2}
        r={radius}
        strokeWidth={strokeWidth}
        stroke={color}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
    </svg>
  );
}

export function TrendSparkline({
  values,
  color = "#6ce8d6",
  height = 42,
  width = 220,
  id,
}: {
  values: number[];
  color?: string;
  height?: number;
  width?: number;
  id: string;
}) {
  const series = values.length === 0 ? [0, 0] : values.length === 1 ? [values[0], values[0]] : values;
  const min = Math.min(...series);
  const max = Math.max(...series);
  const span = max - min || 1;
  const padX = 4;
  const padY = 6;
  const plotW = width - padX * 2;
  const plotH = height - padY * 2;

  const coords = series.map((value, index) => {
    const x = padX + (index / (series.length - 1)) * plotW;
    const y = padY + plotH - ((value - min) / span) * plotH;
    return { x: Number(x.toFixed(1)), y: Number(y.toFixed(1)) };
  });

  const linePath = coords.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x},${pt.y}`).join(" ");
  const areaPath = `${linePath} L${coords[coords.length - 1].x},${height - 2} L${coords[0].x},${height - 2} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg className="sparkline-svg" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.34" />
          <stop offset="100%" stopColor={color} stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${id})`} />
      <path d={linePath} fill="none" stroke={color} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx={last.x} cy={last.y} r="2.8" fill={color} />
    </svg>
  );
}

export function FiscalBreakdownBar({
  revenue,
  interest,
  upkeep,
  net,
  treasuryHistory,
}: {
  revenue: number;
  interest: number;
  upkeep: number;
  net: number;
  treasuryHistory: number[];
}) {
  const gross = Math.max(1, revenue + interest + upkeep);
  const revPct = Math.round((Math.max(0, revenue) / gross) * 100);
  const intPct = Math.round((Math.max(0, interest) / gross) * 100);
  const upkPct = Math.max(0, 100 - revPct - intPct);
  const signedNet = `${net >= 0 ? "+" : ""}${Math.round(net)}`;

  return (
    <div className={`fiscal-card ${net < 0 ? "negative" : ""}`}>
      <div className="fiscal-header">
        <span>季度财政展望</span>
        <span className={`fiscal-badge ${net < 0 ? "negative" : "positive"}`}>
          {net >= 0 ? <TrendingUp size={13} /> : <TrendingDown size={13} />}
          {net >= 0 ? "盈余" : "赤字"}
        </span>
      </div>
      <div className="fiscal-main">
        <strong>{signedNet}</strong>
        <div className="fiscal-spark-wrap">
          <TrendSparkline
            values={treasuryHistory}
            color={net < 0 ? "#f77e73" : "#6ce8d6"}
            width={116}
            height={30}
            id="fiscal-mini"
          />
        </div>
      </div>
      <div className="fiscal-stacked-bar" aria-label={`收入 ${revenue}，利息 ${interest}，维护 ${upkeep}`}>
        <i className="seg-rev" style={{ width: `${revPct}%` }} />
        <i className="seg-int" style={{ width: `${intPct}%` }} />
        <i className="seg-upk" style={{ width: `${upkPct}%` }} />
      </div>
      <div className="fiscal-legend">
        <span><em className="dot-rev" />收入 <b>{revenue}</b></span>
        <span><em className="dot-int" />利息 <b>{interest}</b></span>
        <span><em className="dot-upk" />维护 <b>{upkeep}</b></span>
      </div>
    </div>
  );
}

export function MiniBlocRankStrip({
  state,
  viewedBloc,
}: {
  state: GameSnapshot;
  viewedBloc: BlocId;
}) {
  const maxTreasury = Math.max(1, ...BLOCS.map((b) => Math.max(0, state.blocs[b.id].treasury)));
  return (
    <div className="mini-bloc-rank" aria-label="四大集团财政对比">
      <span className="mini-bloc-rank-title">四集团财政对比</span>
      <div className="mini-bloc-rank-bars">
        {BLOCS.map((item) => {
          const actor = state.blocs[item.id];
          const pct = Math.max(6, Math.round((Math.max(0, actor.treasury) / maxTreasury) * 100));
          return (
            <div
              key={item.id}
              className={`rank-row ${item.id === viewedBloc ? "is-viewed" : ""} ${item.id === state.controlledBloc ? "is-controlled" : ""}`}
            >
              <span className="rank-name">{item.name}</span>
              <span className="rank-track">
                <i style={{ width: `${pct}%`, background: item.color }} />
              </span>
              <b className="rank-val">{Math.round(actor.treasury)}</b>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function TelemetryModal({
  state,
  history,
  secondProgress,
  onClose,
}: {
  state: GameSnapshot;
  history: TelemetryPoint[];
  secondProgress: number;
  onClose: () => void;
}) {
  const maxTreasury = Math.max(1, ...BLOCS.map((b) => Math.max(0, state.blocs[b.id].treasury)));
  const maxResearch = Math.max(1, ...BLOCS.map((b) => Math.max(0, state.blocs[b.id].research)));
  const controlledName = state.controlledBloc ? BLOC_MAP[state.controlledBloc].name : "联合政府";
  const progressValue = state.term === 1 ? totalStages(state) : secondProgress;
  const progressMax = state.term === 1 ? 18 : 21;

  const charts = [
    {
      id: "treasury",
      label: "财政余额走势",
      value: `${Math.round(state.treasury)}`,
      color: "#6ce8d6",
      series: history.map((h) => h.treasury),
    },
    {
      id: "research",
      label: "科研储备走势",
      value: `${Math.round(state.research)}`,
      color: "#6cb8f6",
      series: history.map((h) => h.research),
    },
    {
      id: "approval",
      label: "公众支持走势",
      value: `${Math.round(state.approval)}%`,
      color: state.approval < 25 ? "#f77e73" : "#5fe3b8",
      series: history.map((h) => h.approval),
    },
    {
      id: "debt",
      label: "政府债务（上限 280）",
      value: `${Math.round(state.debt)}`,
      color: state.debt > 190 ? "#f77e73" : "#f4be6a",
      series: history.map((h) => h.debt),
    },
  ];

  return (
    <div className="modal-backdrop telemetry-backdrop" onClick={onClose}>
      <section
        className="telemetry-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="telemetry-title"
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close icon-button" onClick={onClose} aria-label="关闭战略态势">
          <X size={18} />
        </button>

        <header className="telemetry-header">
          <div>
            <span className="modal-eyebrow">ORBITAL TELEMETRY / 战略态势中心</span>
            <h2 id="telemetry-title">{controlledName} · 实时数据与全球对比</h2>
          </div>
          <div className="telemetry-progress-pill">
            <ProgressRing value={progressValue} max={progressMax} size={46} strokeWidth={4} />
            <div>
              <small>{state.term === 1 ? "第一任期议程" : "第二任期科技"}</small>
              <strong>{progressValue} <span>/ {progressMax}</span></strong>
            </div>
          </div>
        </header>

        <div className="telemetry-grid">
          <div className="telemetry-section">
            <div className="telemetry-section-title">
              <Activity size={15} />
              <span>核心指标趋势（本会话 {history.length} 个采样点）</span>
            </div>
            <div className="spark-card-grid">
              {charts.map((chart) => (
                <div key={chart.id} className="spark-card">
                  <div className="spark-card-head">
                    <span>{chart.label}</span>
                    <strong style={{ color: chart.color }}>{chart.value}</strong>
                  </div>
                  <TrendSparkline values={chart.series} color={chart.color} id={chart.id} width={220} height={44} />
                </div>
              ))}
            </div>
          </div>

          <div className="telemetry-section">
            <div className="telemetry-section-title">
              <BarChart3 size={15} />
              <span>四大政治集团横向实力对比</span>
            </div>
            <div className="bloc-compare-table">
              {BLOCS.map((bloc) => {
                const actor = state.blocs[bloc.id];
                const isControlled = bloc.id === state.controlledBloc;
                const stages = totalStages(actor);
                return (
                  <div key={bloc.id} className={`bloc-compare-row ${isControlled ? "controlled" : ""}`}>
                    <div className="compare-bloc-label">
                      <i style={{ background: bloc.color }} />
                      <strong>{bloc.name}</strong>
                      <small>{isControlled ? "我方" : "AI"}</small>
                    </div>
                    <div className="compare-bars">
                      <div className="compare-bar-item">
                        <span>财政</span>
                        <div className="bar-shell"><i style={{ width: `${Math.min(100, (Math.max(0, actor.treasury) / maxTreasury) * 100)}%`, background: bloc.color }} /></div>
                        <b>{Math.round(actor.treasury)}</b>
                      </div>
                      <div className="compare-bar-item">
                        <span>科研</span>
                        <div className="bar-shell"><i style={{ width: `${Math.min(100, (Math.max(0, actor.research) / maxResearch) * 100)}%`, background: "#6cb8f6" }} /></div>
                        <b>{Math.round(actor.research)}</b>
                      </div>
                      <div className="compare-bar-item">
                        <span>民意</span>
                        <div className="bar-shell"><i style={{ width: `${Math.min(100, Math.max(0, actor.approval))}%`, background: actor.approval < 25 ? "#f77e73" : "#5fe3b8" }} /></div>
                        <b>{Math.round(actor.approval)}%</b>
                      </div>
                      <div className="compare-bar-item">
                        <span>债务</span>
                        <div className="bar-shell"><i style={{ width: `${Math.min(100, (Math.max(0, actor.debt) / 280) * 100)}%`, background: actor.debt > 190 ? "#f77e73" : "#f4be6a" }} /></div>
                        <b>{Math.round(actor.debt)}</b>
                      </div>
                    </div>
                    <div className="compare-stage-badge">
                      <Globe2 size={12} />
                      {state.term === 1 ? `${stages}/18` : isControlled ? `${secondProgress}/21` : "AI"}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {state.term === 1 && (
            <div className="telemetry-section">
              <div className="telemetry-section-title">
                <Check size={15} />
                <span>六项国家议程完成矩阵</span>
              </div>
              <div className="agenda-matrix">
                {PROJECTS.map((project) => {
                  const stage = state.projects[project.id];
                  return (
                    <div key={project.id} className={`agenda-matrix-item ${stage === 3 ? "done" : ""}`}>
                      <div>
                        <small>{project.code}</small>
                        <strong>{project.shortName}</strong>
                      </div>
                      <div className="matrix-pips">
                        {[0, 1, 2].map((i) => (
                          <i key={i} className={i < stage ? "filled" : ""} />
                        ))}
                      </div>
                      <b>{stage}/3</b>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          <div className="telemetry-section">
            <div className="telemetry-section-title">
              <ScrollText size={15} />
              <span>完整政务公报（最近 {state.logs.length} 条）</span>
            </div>
            <div className="telemetry-log-list">
              {state.logs.map((entry, idx) => (
                <div key={`${entry.turn}-${idx}`} className={`telemetry-log-item ${entry.tone}`}>
                  <span className="log-turn-chip">Q{entry.turn}</span>
                  <p>{entry.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
