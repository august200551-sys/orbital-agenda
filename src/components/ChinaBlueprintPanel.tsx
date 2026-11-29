import { useEffect, useState } from "react";
import type { CSSProperties } from "react";
import {
  ArrowRight, Check, Coins, Compass, Eye, EyeOff, FlaskConical,
  Heart, Layers, MapPin, Orbit, ShieldAlert, Sparkles, Waves, X,
} from "lucide-react";
import {
  CHINA_BLUEPRINT_MAP,
  CHINA_BLUEPRINT_SITES,
  CHINA_MACRO_ZONES,
  type BlueprintDomain,
} from "@/game/china-blueprint";
import type { ActionResult, ChinaBlueprintId, GameController, GameSnapshot, SecondProjectId } from "@/game/types";

const signed = (v: number) => `${v >= 0 ? "+" : ""}${v}`;

export function ChinaBlueprintDrawer({
  state,
  controller,
  onClose,
  onResult,
}: {
  state: GameSnapshot;
  controller: GameController;
  onClose: () => void;
  onResult: (result: ActionResult) => void;
}) {
  const [domain, setDomain] = useState<BlueprintDomain>("land");
  const [selectedId, setSelectedId] = useState<ChinaBlueprintId>(
    state.second.focusedSite ?? "southwest_agri",
  );

  useEffect(() => {
    if (state.second.focusedSite) {
      setSelectedId(state.second.focusedSite);
      setDomain(CHINA_BLUEPRINT_MAP[state.second.focusedSite].domain);
    }
  }, [state.second.focusedSite]);

  const sites = CHINA_BLUEPRINT_SITES.filter((site) => site.domain === domain);
  const active = CHINA_BLUEPRINT_MAP[selectedId] ?? sites[0];
  const deployed = state.second.chinaBlueprint.includes(active.id);
  const deployedCount = state.second.chinaBlueprint.length;
  const canDeployInTerm = state.term === 2 && state.phase === "playing";
  const hasBlockedEvent = !!state.currentEvent || !!state.second.pendingEvents.length;
  const canAfford = state.actions >= active.actionCost && state.treasury >= active.treasuryCost;

  const chooseSite = (id: ChinaBlueprintId) => {
    setSelectedId(id);
    controller.focusChinaBlueprintSite(id);
  };

  return (
    <aside
      className="blueprint-drawer panel"
      style={{ "--site-color": active.color } as CSSProperties}
      aria-label="中国战略区划与海洋蓝图"
    >
      <div className="blueprint-drawer-head">
        <div>
          <span className="eyebrow-chip"><Compass size={12} /> CHINA REGIONAL BLUEPRINT</span>
          <strong>中国战略区划与海洋蓝图</strong>
        </div>
        <div className="blueprint-head-actions">
          <span className="blueprint-count-pill">{deployedCount} / {CHINA_BLUEPRINT_SITES.length}</span>
          <button
            type="button"
            className={`icon-button ${state.second.blueprintOverlay ? "is-active" : ""}`}
            onClick={() => controller.toggleChinaBlueprintOverlay()}
            aria-label={state.second.blueprintOverlay ? "隐藏 3D 区划图层" : "显示 3D 区划图层"}
            title={state.second.blueprintOverlay ? "隐藏 3D 区划图层" : "显示 3D 区划图层"}
          >
            {state.second.blueprintOverlay ? <Eye size={16} /> : <EyeOff size={16} />}
          </button>
          <button
            type="button"
            className="icon-button"
            onClick={onClose}
            aria-label="关闭中国战略蓝图"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <div className="blueprint-macro-strip">
        {CHINA_MACRO_ZONES.map((zone) => (
          <div key={zone.id} className="macro-pill" style={{ "--macro-color": zone.color } as CSSProperties}>
            <i>{zone.index}</i>
            <span>{zone.name}</span>
          </div>
        ))}
      </div>

      <div className="blueprint-domain-tabs">
        <button
          type="button"
          className={domain === "land" ? "active" : ""}
          onClick={() => {
            setDomain("land");
            const first = CHINA_BLUEPRINT_SITES.find((s) => s.domain === "land");
            if (first) chooseSite(first.id);
          }}
        >
          <Layers size={14} />陆域区划 (4)
        </button>
        <button
          type="button"
          className={domain === "marine" ? "active" : ""}
          onClick={() => {
            setDomain("marine");
            const first = CHINA_BLUEPRINT_SITES.find((s) => s.domain === "marine");
            if (first) chooseSite(first.id);
          }}
        >
          <Waves size={14} />海洋与远景 (4)
        </button>
      </div>

      <div className="blueprint-site-grid">
        {sites.map((site) => {
          const isDeployed = state.second.chinaBlueprint.includes(site.id);
          return (
            <button
              key={site.id}
              type="button"
              className={`blueprint-site-chip ${active.id === site.id ? "active" : ""} ${isDeployed ? "deployed" : ""}`}
              style={{ "--chip-color": site.color } as CSSProperties}
              onClick={() => chooseSite(site.id)}
            >
              <span className="site-chip-dot" />
              <span className="site-chip-copy">
                <strong>{site.shortName}</strong>
                <small>{site.region}</small>
              </span>
              {isDeployed && <Check size={13} className="site-chip-check" />}
            </button>
          );
        })}
      </div>

      <div className="blueprint-detail-card">
        <div className="blueprint-detail-top">
          <span className="blueprint-badge">{active.badge}</span>
          <span className="blueprint-coords">
            <MapPin size={11} />
            E {active.coords[0].toFixed(1)}° · N {active.coords[1].toFixed(1)}°
          </span>
        </div>

        <h3>{active.name}</h3>
        <p className="blueprint-summary">{active.summary}</p>

        <ul className="blueprint-pillars">
          {active.pillars.map((pillar) => (
            <li key={pillar}>{pillar}</li>
          ))}
        </ul>

        {active.term3Note && (
          <div className="blueprint-horizon-note">
            <ShieldAlert size={14} />
            <span>{active.term3Note}</span>
          </div>
        )}

        <div className="blueprint-economics">
          <div className="blueprint-costs">
            <span><Coins size={12} />财政 <b>{active.treasuryCost}</b></span>
            <span><Orbit size={12} />行政 <b>{active.actionCost}</b></span>
          </div>
          <div className="blueprint-rewards">
            {active.effects.research && (
              <span className="effect-pill positive"><FlaskConical size={11} />科研 {signed(active.effects.research)}</span>
            )}
            {active.effects.approval && (
              <span className="effect-pill positive"><Heart size={11} />民意 {signed(active.effects.approval)}%</span>
            )}
            {active.effects.debt && (
              <span className="effect-pill positive">债务 {signed(active.effects.debt)}</span>
            )}
          </div>
        </div>

        {deployed ? (
          <div className="blueprint-deployed-banner">
            <Check size={15} />
            <span>
              {active.stage === "deployable"
                ? "已正式部署落地 · 3D 坐标信标已激活"
                : active.stage === "theory_term3"
                  ? "已完成理论立项 · 留待第三任期初次装机"
                  : "已完成远景地质论证 · 陆海协同蓝图归档"}
            </span>
          </div>
        ) : canDeployInTerm ? (
          <button
            type="button"
            className="primary-button blueprint-deploy-btn"
            disabled={hasBlockedEvent || !canAfford}
            onClick={() => onResult(controller.deployChinaBlueprintSite(active.id))}
          >
            {active.stage === "deployable"
              ? "批准战略部署"
              : active.stage === "theory_term3"
                ? "完成第二任期理论立项（第三任期装机）"
                : "批准远景预研立项"}
            <ArrowRight size={15} />
          </button>
        ) : (
          <div className="blueprint-preview-banner">
            <Sparkles size={14} />
            <span>第一任期 3D 蓝图预览中 · 进入第二任期后可正式立项部署</span>
          </div>
        )}
      </div>
    </aside>
  );
}

export function BlueprintProjectLinks({
  state,
  projectId,
  controller,
  onOpenBlueprint,
}: {
  state: GameSnapshot;
  projectId: SecondProjectId;
  controller: GameController;
  onOpenBlueprint?: () => void;
}) {
  if (state.controlledBloc !== "china") return null;
  const linked = CHINA_BLUEPRINT_SITES.filter((site) => site.projectLink === projectId);
  if (linked.length === 0) return null;

  return (
    <div className="blueprint-linked-box">
      <div className="blueprint-linked-head">
        <span><Compass size={12} /> 关联中国战略蓝图节点</span>
        <button
          type="button"
          className="mini-log-more"
          onClick={() => {
            controller.toggleChinaBlueprintOverlay(true);
            onOpenBlueprint?.();
          }}
        >
          展开 3D 蓝图
        </button>
      </div>
      <div className="blueprint-linked-list">
        {linked.map((site) => {
          const done = state.second.chinaBlueprint.includes(site.id);
          return (
            <button
              key={site.id}
              type="button"
              className={`blueprint-linked-item ${done ? "done" : ""}`}
              style={{ "--chip-color": site.color } as CSSProperties}
              onClick={() => {
                controller.focusChinaBlueprintSite(site.id);
                onOpenBlueprint?.();
              }}
            >
              <i className="site-chip-dot" />
              <span>
                <strong>{site.shortName}</strong>
                <small>{site.stageLabel}</small>
              </span>
              {done ? <Check size={14} /> : <ArrowRight size={14} />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
