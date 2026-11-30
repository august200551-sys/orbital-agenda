import { AudioSystem } from "./audio";
import { GameLoop } from "./engine";
import { OrbitalScene } from "./scene";
import { Simulation } from "./simulation";
import type { GameController } from "./types";

declare global {
  interface Window {
    __GAME_READY__?: boolean;
    __gameDebug?: () => unknown;
  }
}

let session: { dispose: () => void } | null = null;

export function startGame(canvas: HTMLCanvasElement): GameController {
  stopGame();
  const simulation = new Simulation();
  const audio = new AudioSystem();
  const scene = new OrbitalScene(canvas, (zone) => {
    simulation.selectZone(zone);
    audio.sfx("ui");
  }, (bloc) => {
    simulation.selectBloc(bloc);
    audio.sfx("ui");
  }, () => {
    simulation.focusTaiwan("taiwan");
    audio.sfx("ui");
  }, () => {
    simulation.setTsmcOpen(true);
    audio.sfx("ui");
  }, (progress) => {
    simulation.updateLunarMappingProgress(progress);
  }, (siteId) => {
    simulation.focusChinaBlueprintSite(siteId);
    audio.sfx("ui");
  });

  const startNew = () => {
    simulation.startNew();
    audio.startMusic();
    audio.sfx("ui");
  };
  const controller: GameController = {
    getSnapshot: simulation.getSnapshot,
    subscribe: simulation.subscribe,
    startNew,
    startSecondTerm: () => {
      simulation.startSecondTerm();
      audio.startMusic();
      audio.sfx("move");
    },
    continueSaved: () => {
      const loaded = simulation.continueSaved();
      if (loaded) { audio.startMusic(); audio.sfx("ui"); }
      return loaded;
    },
    hasSave: simulation.hasSave,
    invest: (id) => {
      const result = simulation.invest(id);
      audio.sfx(result.ok ? "pickup" : "hit");
      return result;
    },
    setPolicy: (id) => {
      const result = simulation.setPolicy(id);
      audio.sfx(result.ok ? "ui" : "hit");
      return result;
    },
    resolveEvent: (id) => { simulation.resolveEvent(id); audio.sfx("ui"); },
    confirmLunarScienceEvent: () => { simulation.confirmLunarScienceEvent(); audio.sfx("pickup"); },
    confirmChangeMissionEvent: () => { simulation.confirmChangeMissionEvent(); audio.sfx("pickup"); },
    advanceTurn: () => {
      const result = simulation.advanceTurn();
      audio.sfx(result.ok ? "move" : "hit");
      const phase = simulation.getSnapshot().phase;
      if (phase === "victory") audio.sfx("win");
      if (phase === "gameover") audio.sfx("lose");
      return result;
    },
    selectProject: (id) => { simulation.selectProject(id); audio.sfx("ui"); },
    selectSecondProject: (id) => { simulation.selectSecondProject(id); audio.sfx("ui"); },
    focusTaiwan: (panel) => { simulation.focusTaiwan(panel); audio.sfx("move"); },
    closeTaiwan: () => { simulation.closeTaiwan(); audio.sfx("ui"); },
    setTsmcOpen: (open) => { simulation.setTsmcOpen(open); audio.sfx("ui"); },
    toggleChinaBlueprintOverlay: (open) => { simulation.toggleChinaBlueprintOverlay(open); audio.sfx("ui"); },
    focusChinaBlueprintSite: (id) => { simulation.focusChinaBlueprintSite(id); audio.sfx("move"); },
    deployChinaBlueprintSite: (id) => {
      const result = simulation.deployChinaBlueprintSite(id);
      audio.sfx(result.ok ? "pickup" : "hit");
      return result;
    },
    unlockQuantumComputer: (year) => {
      const result = simulation.unlockQuantumComputer(year);
      audio.sfx(result.ok ? "pickup" : "hit");
      return result;
    },
    purchaseChip: (year) => {
      const result = simulation.purchaseChip(year);
      audio.sfx(result.ok ? "pickup" : "hit");
      return result;
    },
    resolveSecondEvent: (id) => { simulation.resolveSecondEvent(id); audio.sfx("ui"); },
    selectZone: simulation.selectZone,
    selectBloc: (id) => { simulation.selectBloc(id); audio.sfx("ui"); },
    switchToViewedBloc: () => {
      const result = simulation.switchToViewedBloc();
      audio.sfx(result.ok ? "pickup" : "hit");
      return result;
    },
    pause: simulation.pause,
    resume: simulation.resume,
    returnToTitle: simulation.returnToTitle,
    toggleMute: () => audio.toggleMute(),
    isMuted: () => audio.muted,
    clearSave: simulation.clearSave,
    toggleGalaxyMode: () => {
      const enabled = scene.setGalaxyMode(!scene.isGalaxyMode());
      if (!enabled) scene.sync(simulation.getSnapshot());
      window.dispatchEvent(new CustomEvent("galaxy-mode", { detail: enabled }));
      return enabled;
    },
    isGalaxyMode: () => scene.isGalaxyMode(),
    focusGalaxyCore: () => { scene.focusGalaxyCore(); audio.sfx("move"); },
  };

  const unsubscribe = simulation.subscribe(() => {
    const state = simulation.getSnapshot();
    scene.sync(state);
    audio.setIntensity((state.debt / 280) * 0.65 + (1 - state.approval / 100) * 0.35);
  });
  scene.sync(simulation.getSnapshot());
  const loop = new GameLoop({
    update: (dt) => scene.update(dt, simulation.getSnapshot().phase !== "paused"),
    render: () => {
      scene.render();
      window.__GAME_READY__ = true;
    },
  });
  loop.start();

  const onKey = (event: KeyboardEvent) => {
    if (event.repeat) return;
    const target = event.target as HTMLElement | null;
    if (target?.tagName === "INPUT" || target?.tagName === "TEXTAREA") return;
    const state = simulation.getSnapshot();
    const phase = state.phase;
    if ((state.lunarScienceEvent || state.changeMissionEvent) && (event.code === "Escape" || event.code === "KeyP" || event.code === "Space")) {
      event.preventDefault();
      return;
    }
    if (event.code === "Space" && (phase === "title" || phase === "victory" || phase === "gameover")) {
      event.preventDefault();
      const state = simulation.getSnapshot();
      if (phase === "victory" && state.term === 1) {
        controller.startSecondTerm();
      } else startNew();
    } else if ((event.code === "Escape" || event.code === "KeyP") && phase === "playing") {
      event.preventDefault(); simulation.pause(); audio.sfx("ui");
    } else if ((event.code === "Escape" || event.code === "KeyP" || event.code === "Space") && phase === "paused") {
      event.preventDefault(); simulation.resume(); audio.sfx("ui");
    } else if (event.code === "KeyM") {
      audio.toggleMute();
    } else if (event.code === "KeyG" && (phase === "playing" || phase === "paused") && target?.tagName !== "BUTTON") {
      event.preventDefault();
      controller.toggleGalaxyMode();
      audio.sfx("ui");
    }
  };
  window.addEventListener("keydown", onKey);
  window.__gameDebug = () => ({ state: simulation.getSnapshot(), performance: scene.getPerformance() });

  session = {
    dispose: () => {
      loop.stop();
      unsubscribe();
      window.removeEventListener("keydown", onKey);
      scene.dispose();
      audio.dispose();
      delete window.__gameDebug;
      window.__GAME_READY__ = false;
    },
  };
  return controller;
}

export function stopGame(): void {
  session?.dispose();
  session = null;
}
