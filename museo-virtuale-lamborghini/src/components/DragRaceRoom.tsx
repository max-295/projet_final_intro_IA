import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  Flag,
  RotateCcw,
  Volume2,
  VolumeX
} from 'lucide-react';
import { LamborghiniCar } from '../data/lamborghiniCars';
import { DragRace3DScene } from '../engine/dragRaceScene';
import { prefetchCarModelBuffer } from '../engine/modelLoader';

interface DragRaceRoomProps {
  cars: LamborghiniCar[];
  car1Id: string;
  car2Id: string;
  onChangeCar1: (id: string) => void;
  onChangeCar2: (id: string) => void;
  onExitToMuseum: () => void;
}

type RacePhase = 'setup' | 'countdown' | 'racing' | 'finished';

interface RacerState {
  car: LamborghiniCar;
  isPlayer: boolean;
  dist: number;
  speed: number; // m/s
  gear: number;
  rpm: number;
  pitchAngle: number;
  gearMaxSpeeds: number[];
  finished: boolean;
  finishTime: number | null;
  finishSpeedKmh: number;
  timeTo100: number | null;
  perfectShifts: number;
  shiftCooldown: number;
  flameTimer: number;
}

interface RaceResultSummary {
  p1: {
    name: string;
    finishTime: number;
    finishSpeedKmh: number;
    timeTo100: number | null;
    perfectShifts: number;
  };
  p2: {
    name: string;
    finishTime: number;
    finishSpeedKmh: number;
    timeTo100: number | null;
  };
  p1Won: boolean;
  margin: number;
}

function createRacerState(car: LamborghiniCar, isPlayer: boolean): RacerState {
  const topMs = (car.topSpeedKmh / 3.6) * 1.04;
  const gearMaxSpeeds: number[] = [];
  for (let g = 1; g <= car.gears; g++) {
    const progress = g / car.gears;
    gearMaxSpeeds.push(Math.max(17, topMs * Math.pow(progress, 1.32)));
  }

  return {
    car,
    isPlayer,
    dist: 0,
    speed: 0,
    gear: 1,
    rpm: 1400,
    pitchAngle: 0,
    gearMaxSpeeds,
    finished: false,
    finishTime: null,
    finishSpeedKmh: 0,
    timeTo100: null,
    perfectShifts: 0,
    shiftCooldown: 0,
    flameTimer: 0
  };
}

export const DragRaceRoom: React.FC<DragRaceRoomProps> = ({
  cars,
  car1Id,
  car2Id,
  onChangeCar1,
  onChangeCar2,
  onExitToMuseum
}) => {
  const car1 = useMemo(
    () => cars.find((c) => c.id === car1Id) ?? cars[cars.length - 1],
    [cars, car1Id]
  );
  const car2 = useMemo(
    () => cars.find((c) => c.id === car2Id) ?? cars[8],
    [cars, car2Id]
  );

  const [phase, setPhase] = useState<RacePhase>('setup');
  const [manualMode, setManualMode] = useState(true);
  const [autoGas, setAutoGas] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [gasHeld, setGasHeld] = useState(false);

  const [hudTimer, setHudTimer] = useState('00.000');
  const [hudSpeed, setHudSpeed] = useState(0);
  const [hudGear, setHudGear] = useState(1);
  const [hudP1Pct, setHudP1Pct] = useState(0);
  const [hudP2Pct, setHudP2Pct] = useState(0);
  const [treeStage, setTreeStage] = useState(0);
  const [shiftBanner, setShiftBanner] = useState<{ text: string; color: string } | null>(null);
  const [results, setResults] = useState<RaceResultSummary | null>(null);
  const [loading3DCars, setLoading3DCars] = useState(false);

  const trackMountRef = useRef<HTMLDivElement | null>(null);
  const scene3DRef = useRef<DragRace3DScene | null>(null);
  const rpmCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const loading3DCarsRef = useRef(false);

  const simRef = useRef<{
    phase: RacePhase;
    raceTime: number;
    countdownTimer: number;
    p1: RacerState;
    p2: RacerState;
    frameId: number;
    lastTime: number;
  }>({
    phase: 'setup',
    raceTime: 0,
    countdownTimer: 0,
    p1: createRacerState(car1, true),
    p2: createRacerState(car2, false),
    frameId: 0,
    lastTime: 0
  });

  const configRef = useRef({ manualMode, autoGas, soundEnabled, gasHeld });
  configRef.current = { manualMode, autoGas, soundEnabled, gasHeld };

  const audioRef = useRef<{
    ctx: AudioContext | null;
    osc: OscillatorNode | null;
    subOsc: OscillatorNode | null;
    gain: GainNode | null;
  }>({ ctx: null, osc: null, subOsc: null, gain: null });

  const feedbackTimerRef = useRef<number>(0);

  const stopEngineSound = useCallback(() => {
    const a = audioRef.current;
    if (a.osc) {
      try {
        a.osc.stop();
        a.osc.disconnect();
      } catch {
        // ignore
      }
      a.osc = null;
    }
    if (a.subOsc) {
      try {
        a.subOsc.stop();
        a.subOsc.disconnect();
      } catch {
        // ignore
      }
      a.subOsc = null;
    }
  }, []);

  const startEngineSound = useCallback(() => {
    if (!configRef.current.soundEnabled) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!audioRef.current.ctx) {
        audioRef.current.ctx = new AudioCtx();
      }
      const ctx = audioRef.current.ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }
      stopEngineSound();

      const osc = ctx.createOscillator();
      const subOsc = ctx.createOscillator();
      const filter = ctx.createBiquadFilter();
      const gain = ctx.createGain();

      filter.type = 'lowpass';
      filter.frequency.value = 520;

      osc.type = 'sawtooth';
      osc.frequency.value = 64;

      subOsc.type = 'triangle';
      subOsc.frequency.value = 32;

      gain.gain.value = 0.05;

      osc.connect(filter);
      subOsc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);

      osc.start();
      subOsc.start();

      audioRef.current.osc = osc;
      audioRef.current.subOsc = subOsc;
      audioRef.current.gain = gain;
    } catch {
      // Web Audio bloqué ou indisponible
    }
  }, [stopEngineSound]);

  const updateEngineSound = useCallback((rpmRatio: number) => {
    const a = audioRef.current;
    if (!a.ctx || !a.osc || !a.subOsc || !configRef.current.soundEnabled) return;
    const clamped = Math.max(0, Math.min(1.1, rpmRatio));
    const freq = 58 + clamped * 245;
    a.osc.frequency.setTargetAtTime(freq, a.ctx.currentTime, 0.03);
    a.subOsc.frequency.setTargetAtTime(freq * 0.5, a.ctx.currentTime, 0.03);
  }, []);

  const showShiftFeedback = useCallback((text: string, color: string) => {
    setShiftBanner({ text, color });
    clearTimeout(feedbackTimerRef.current);
    feedbackTimerRef.current = window.setTimeout(() => {
      setShiftBanner(null);
    }, 850);
  }, []);

  const shiftPlayer = useCallback(
    (delta: number) => {
      const sim = simRef.current;
      if (sim.phase !== 'racing' || !configRef.current.manualMode || sim.p1.finished) {
        return;
      }
      const nextGear = sim.p1.gear + delta;
      if (nextGear < 1 || nextGear > sim.p1.car.gears) return;

      if (delta > 0) {
        const ratio = sim.p1.rpm / sim.p1.car.redlineRpm;
        if (ratio >= 0.84 && ratio <= 0.985) {
          sim.p1.perfectShifts++;
          sim.p1.speed += 1.55;
          sim.p1.flameTimer = 0.24;
          showShiftFeedback('Passage parfait !', '#38bdf8');
        } else if (ratio < 0.62) {
          showShiftFeedback('Trop tôt', '#f59e0b');
        } else {
          sim.p1.flameTimer = 0.16;
          showShiftFeedback(`Rapport ${nextGear}`, '#cbd5e1');
        }
      }

      sim.p1.gear = nextGear;
      sim.p1.shiftCooldown = 0.08;
      const gearMax = sim.p1.gearMaxSpeeds[sim.p1.gear - 1];
      sim.p1.rpm = Math.max(2200, (sim.p1.speed / gearMax) * sim.p1.car.redlineRpm);
    },
    [showShiftFeedback]
  );

  const drawTachometer = useCallback(() => {
    const canvas = rpmCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const sim = simRef.current;
    const cx = w / 2;
    const cy = h - 18;
    const radius = 124;
    const maxNum = Math.ceil(sim.p1.car.redlineRpm / 1000);
    const startAngle = Math.PI * 1.08;
    const endAngle = Math.PI * 1.92;
    const totalAngle = endAngle - startAngle;

    ctx.beginPath();
    ctx.arc(cx, cy, radius + 10, Math.PI, 0);
    ctx.fillStyle = '#12151c';
    ctx.fill();
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#475060';
    ctx.stroke();

    const steps = maxNum * 5;
    for (let i = 0; i <= steps; i++) {
      const frac = i / steps;
      const angle = startAngle + frac * totalAngle;
      const isMajor = i % 5 === 0;
      const rpmVal = frac * maxNum * 1000;
      const redline = sim.p1.car.redlineRpm;

      let tickColor = '#e2e8f0';
      if (rpmVal >= redline * 0.96) tickColor = '#ef4444';
      else if (rpmVal >= redline * 0.84) tickColor = '#38bdf8';

      const rOut = radius - 6;
      const rIn = isMajor ? radius - 22 : radius - 14;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(angle) * rIn, cy + Math.sin(angle) * rIn);
      ctx.lineTo(cx + Math.cos(angle) * rOut, cy + Math.sin(angle) * rOut);
      ctx.strokeStyle = tickColor;
      ctx.lineWidth = isMajor ? 3 : 1.5;
      ctx.stroke();

      if (isMajor) {
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 14px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(
          String(i / 5),
          cx + Math.cos(angle) * (radius - 36),
          cy + Math.sin(angle) * (radius - 36)
        );
      }
    }

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'italic bold 12px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('RPMx1000', cx, cy - 36);

    const rpmFrac = Math.min(1.03, Math.max(0, sim.p1.rpm / (maxNum * 1000)));
    const needleAngle = startAngle + rpmFrac * totalAngle;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(
      cx + Math.cos(needleAngle) * (radius - 10),
      cy + Math.sin(needleAngle) * (radius - 10)
    );
    ctx.strokeStyle = '#ff2a2a';
    ctx.lineWidth = 4;
    ctx.shadowColor = '#ff2a2a';
    ctx.shadowBlur = 8;
    ctx.stroke();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, 11, 0, Math.PI * 2);
    ctx.fillStyle = '#2d333f';
    ctx.fill();
  }, []);

  const updateRacerPhysics = (r: RacerState, dt: number, throttle: number, raceTime: number) => {
    if (r.flameTimer > 0) r.flameTimer = Math.max(0, r.flameTimer - dt);

    if (r.finished) {
      r.speed *= 0.992;
      r.dist += r.speed * dt;
      return;
    }

    if (r.shiftCooldown > 0) r.shiftCooldown -= dt;

    const redline = r.car.redlineRpm;
    const gearMax = r.gearMaxSpeeds[r.gear - 1];

    if (!r.isPlayer || !configRef.current.manualMode) {
      const shiftPoint = r.isPlayer ? 0.94 : 0.915;
      if (r.rpm >= redline * shiftPoint && r.gear < r.car.gears) {
        r.gear++;
        r.shiftCooldown = 0.09;
        r.flameTimer = 0.2;
      }
    }

    const rpmNorm = Math.min(1.02, r.rpm / redline);
    let torqueFactor = 0.56 + 0.48 * Math.sin(Math.min(1, rpmNorm) * Math.PI * 0.85);
    if (rpmNorm >= 0.995) torqueFactor *= 0.28;
    if (r.shiftCooldown > 0) torqueFactor *= 0.45;

    const watts = r.car.hp * 735.5;
    const eff = r.car.awd ? 0.89 : 0.86;
    const effectivePower = watts * eff * torqueFactor * throttle;

    const gripCoeff = r.car.awd ? 1.28 : r.car.annee < 1995 ? 0.88 : 1.08;
    const maxTraction = r.car.massKg * 9.81 * gripCoeff;
    const engineForce = Math.min(maxTraction, effectivePower / Math.max(r.speed, 9.5));

    const aeroDrag = 0.5 * 1.225 * r.car.cd * 2.05 * r.speed * r.speed;
    const rolling = r.car.massKg * 9.81 * 0.015;

    const accel = (engineForce - aeroDrag - rolling) / r.car.massKg;
    r.speed = Math.max(0, r.speed + accel * dt);

    if (r.speed > gearMax) r.speed = gearMax;

    if (r.dist < 25 && throttle > 0.5 && Math.random() < 0.45) {
      scene3DRef.current?.spawnSmoke(r.isPlayer ? 'p1' : 'p2', r.dist);
    }

    r.dist += r.speed * dt;
    r.pitchAngle += (accel * -0.004 - r.pitchAngle) * 0.2;

    const targetRpm = Math.max(1400, (r.speed / gearMax) * redline);
    r.rpm += (targetRpm - r.rpm) * 0.35;

    if (r.timeTo100 === null && r.speed * 3.6 >= 100) {
      r.timeTo100 = raceTime;
    }

    if (r.dist >= 400) {
      r.finished = true;
      r.finishTime = raceTime;
      r.finishSpeedKmh = r.speed * 3.6;
    }
  };

  const isArenaActive = phase !== 'setup';

  // Monter la scène 3D dès qu'on quitte l'écran de configuration (sans la démonter entre countdown/racing/finished)
  useEffect(() => {
    if (!isArenaActive) {
      if (scene3DRef.current) {
        scene3DRef.current.dispose();
        scene3DRef.current = null;
      }
      loading3DCarsRef.current = false;
      setLoading3DCars(false);
      void prefetchCarModelBuffer(car1.modelFile);
      void prefetchCarModelBuffer(car2.modelFile);
      return;
    }

    const container = trackMountRef.current;
    if (!container || scene3DRef.current) return;

    const scene3d = new DragRace3DScene(container);
    scene3DRef.current = scene3d;
    let cancelled = false;

    const loadModels = async () => {
      loading3DCarsRef.current = true;
      setLoading3DCars(true);
      await Promise.all([
        scene3d.loadCarForLane('p1', car1),
        scene3d.loadCarForLane('p2', car2)
      ]);
      if (!cancelled) {
        loading3DCarsRef.current = false;
        setLoading3DCars(false);
      }
    };
    void loadModels();

    const onResize = () => scene3d.resize();
    window.addEventListener('resize', onResize);

    return () => {
      cancelled = true;
      loading3DCarsRef.current = false;
      window.removeEventListener('resize', onResize);
      scene3d.dispose();
      scene3DRef.current = null;
    };
  }, [isArenaActive, car1, car2]);

  const startRace = useCallback(() => {
    const sim = simRef.current;
    cancelAnimationFrame(sim.frameId);
    clearTimeout(sim.frameId);

    sim.p1 = createRacerState(car1, true);
    sim.p2 = createRacerState(car2, false);
    sim.phase = 'countdown';
    sim.raceTime = 0;
    sim.countdownTimer = 2.6;
    sim.lastTime = performance.now();

    setPhase('countdown');
    setResults(null);
    setShiftBanner(null);
    setTreeStage(0);
    setHudTimer('00.000');
    setHudSpeed(0);
    setHudGear(1);
    setHudP1Pct(0);
    setHudP2Pct(0);

    startEngineSound();

    const tick = () => {
      if (simRef.current.phase === 'setup') return;
      const now = performance.now();
      const dt = Math.min((now - sim.lastTime) / 1000, 0.04);
      sim.lastTime = now;

      if (sim.phase === 'countdown') {
        if (!loading3DCarsRef.current) {
          sim.countdownTimer -= dt;
        }
        const elapsed = 2.6 - sim.countdownTimer;
        if (elapsed > 1.9) setTreeStage(3);
        else if (elapsed > 1.2) setTreeStage(2);
        else if (elapsed > 0.5) setTreeStage(1);

        const thr = configRef.current.autoGas || configRef.current.gasHeld ? 1 : 0.25;
        const target = 1200 + thr * (sim.p1.car.redlineRpm * 0.68);
        sim.p1.rpm += (target - sim.p1.rpm) * 0.12;
        sim.p2.rpm += (sim.p2.car.redlineRpm * 0.65 - sim.p2.rpm) * 0.12;

        if (sim.countdownTimer <= 0) {
          setTreeStage(4);
          sim.phase = 'racing';
          setPhase('racing');
          if (thr > 0.8) {
            sim.p1.speed += 1.2;
          }
          window.setTimeout(() => {
            if (simRef.current.phase === 'racing') setTreeStage(5);
          }, 1100);
        }
      } else if (sim.phase === 'racing') {
        sim.raceTime += dt;
        const playerThrottle =
          configRef.current.autoGas || configRef.current.gasHeld || !configRef.current.manualMode
            ? 1
            : 0;

        updateRacerPhysics(sim.p1, dt, playerThrottle, sim.raceTime);
        updateRacerPhysics(sim.p2, dt, 1, sim.raceTime);

        if (sim.p1.finished && sim.p2.finished) {
          sim.phase = 'finished';
          setPhase('finished');
          stopEngineSound();

          const t1 = sim.p1.finishTime ?? sim.raceTime;
          const t2 = sim.p2.finishTime ?? sim.raceTime;
          setResults({
            p1: {
              name: sim.p1.car.shortName,
              finishTime: t1,
              finishSpeedKmh: sim.p1.finishSpeedKmh,
              timeTo100: sim.p1.timeTo100,
              perfectShifts: sim.p1.perfectShifts
            },
            p2: {
              name: sim.p2.car.shortName,
              finishTime: t2,
              finishSpeedKmh: sim.p2.finishSpeedKmh,
              timeTo100: sim.p2.timeTo100
            },
            p1Won: t1 <= t2,
            margin: Math.abs(t1 - t2)
          });
        }
      }

      updateEngineSound(sim.p1.rpm / sim.p1.car.redlineRpm);

      setHudTimer(sim.raceTime.toFixed(3).padStart(6, '0'));
      setHudSpeed(Math.round(sim.p1.speed * 3.6));
      setHudGear(sim.p1.gear);
      setHudP1Pct(Math.min(100, (sim.p1.dist / 400) * 100));
      setHudP2Pct(Math.min(100, (sim.p2.dist / 400) * 100));

      const p1Gas = configRef.current.autoGas || configRef.current.gasHeld || !configRef.current.manualMode;
      const isCountdown = sim.phase === 'countdown';
      const p1Burnout = (isCountdown && p1Gas) || (sim.phase === 'racing' && sim.p1.dist < 22 && p1Gas);
      const p2Burnout = isCountdown || (sim.phase === 'racing' && sim.p2.dist < 22);

      scene3DRef.current?.updateFrame({
        dt,
        p1Dist: sim.p1.dist,
        p1Pitch: sim.p1.pitchAngle,
        p1Speed: sim.p1.speed,
        p1Flame: sim.p1.flameTimer > 0,
        p1Burnout,
        p2Dist: sim.p2.dist,
        p2Pitch: sim.p2.pitchAngle,
        p2Speed: sim.p2.speed,
        p2Flame: sim.p2.flameTimer > 0,
        p2Burnout
      });
      drawTachometer();

      if (sim.phase !== 'setup') {
        if (scene3DRef.current) {
          sim.frameId = scene3DRef.current.scheduleNextFrame(tick);
        } else {
          sim.frameId = requestAnimationFrame(tick);
        }
      }
    };

    window.setTimeout(() => {
      sim.lastTime = performance.now();
      tick();
    }, 50);
  }, [car1, car2, drawTachometer, startEngineSound, stopEngineSound, updateEngineSound]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (simRef.current.phase !== 'countdown' && simRef.current.phase !== 'racing') return;
      if (e.code === 'ArrowUp' || e.code === 'Space' || e.code === 'KeyE') {
        e.preventDefault();
        if (!e.repeat) shiftPlayer(1);
      } else if (e.code === 'ArrowDown' || e.code === 'KeyQ') {
        e.preventDefault();
        if (!e.repeat) shiftPlayer(-1);
      } else if (e.code === 'KeyW' || e.code === 'KeyZ') {
        setGasHeld(true);
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'KeyW' || e.code === 'KeyZ') {
        setGasHeld(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);

    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      cancelAnimationFrame(simRef.current.frameId);
      clearTimeout(simRef.current.frameId);
      clearTimeout(feedbackTimerRef.current);
      stopEngineSound();
    };
  }, [shiftPlayer, stopEngineSound]);

  const handleBackToSetup = () => {
    cancelAnimationFrame(simRef.current.frameId);
    clearTimeout(simRef.current.frameId);
    stopEngineSound();
    simRef.current.phase = 'setup';
    setPhase('setup');
    setResults(null);
  };

  const handleExit = () => {
    cancelAnimationFrame(simRef.current.frameId);
    clearTimeout(simRef.current.frameId);
    stopEngineSound();
    simRef.current.phase = 'setup';
    onExitToMuseum();
  };

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      if (!next) stopEngineSound();
      return next;
    });
  };

  return (
    <div className="fixed inset-0 z-40 flex flex-col bg-[#0a0d14] text-slate-100">
      <header className="flex items-center justify-between gap-6 px-6 py-3.5 bg-[#0f1420] border-b border-white/10">
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-display text-sm font-bold tracking-[0.18em] text-amber-400 uppercase whitespace-nowrap">
            Drag Arena 3D
          </span>
          <span className="text-slate-500 text-xs" aria-hidden="true">·</span>
          <span className="text-sm font-medium text-slate-200 truncate">
            Salle Drag Race 400 mètres
          </span>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={toggleSound}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 transition-colors cursor-pointer whitespace-nowrap"
          >
            {soundEnabled ? (
              <Volume2 className="w-3.5 h-3.5 text-amber-400" />
            ) : (
              <VolumeX className="w-3.5 h-3.5 text-slate-400" />
            )}
            <span>{soundEnabled ? 'Son : ON' : 'Son : OFF'}</span>
          </button>

          <button
            type="button"
            onClick={handleExit}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-100 transition-colors cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Retour au Salon 3D</span>
          </button>
        </div>
      </header>

      {/* ÉTAPE 1 : SÉLECTION DES 2 LAMBORGHINI */}
      {phase === 'setup' && (
        <div className="flex-1 overflow-y-auto custom-scroll flex flex-col items-center justify-center p-6 sm:p-8 bg-gradient-to-b from-[#131926] to-[#090b10]">
          <div className="w-full max-w-5xl">
            <div className="text-center mb-7">
              <p className="text-xs font-semibold tracking-widest uppercase text-amber-400 mb-1.5">
                Duel d’accélération 3D · 1/4 de mile
              </p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white text-balance">
                Sélectionnez les deux Lamborghini à affronter
              </h2>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-[1fr_auto_1fr] gap-5 items-center mb-7">
              {/* Voiture 1 (Joueur) */}
              <div className="rounded-2xl bg-[#121723] border border-amber-400/35 p-5 sm:p-6">
                <div className="text-xs font-semibold tracking-wider uppercase text-amber-400 mb-1">
                  Voiture 1 · Voie du bas (Vous)
                </div>
                <select
                  aria-label="Sélectionner la voiture 1"
                  value={car1.id}
                  onChange={(e) => onChangeCar1(e.target.value)}
                  className="w-full mt-2 mb-4 px-3.5 py-2.5 rounded-xl bg-[#090c12] border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-amber-400"
                >
                  {cars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.annee} — {c.shortName} ({c.hp} ch)
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <span className="block text-slate-400 mb-0.5">Puissance</span>
                    <strong className="font-mono-tabular text-sm text-white">{car1.hp} ch</strong>
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <span className="block text-slate-400 mb-0.5">Masse</span>
                    <strong className="font-mono-tabular text-sm text-white">{car1.massKg} kg</strong>
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <span className="block text-slate-400 mb-0.5">Rapport P/P</span>
                    <strong className="font-mono-tabular text-sm text-amber-400">
                      {(car1.massKg / car1.hp).toFixed(2)} kg/ch
                    </strong>
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <span className="block text-slate-400 mb-0.5">Transmission</span>
                    <strong className="text-sm text-white">
                      {car1.awd ? 'AWD' : 'RWD'} · {car1.gears} rap.
                    </strong>
                  </div>
                </div>
              </div>

              <div className="mx-auto w-14 h-14 rounded-full bg-amber-400 text-slate-950 font-display font-black text-lg flex items-center justify-center shadow-lg">
                VS
              </div>

              {/* Voiture 2 (Adversaire) */}
              <div className="rounded-2xl bg-[#121723] border border-sky-400/35 p-5 sm:p-6">
                <div className="text-xs font-semibold tracking-wider uppercase text-sky-400 mb-1">
                  Voiture 2 · Voie du haut (Adversaire)
                </div>
                <select
                  aria-label="Sélectionner la voiture 2"
                  value={car2.id}
                  onChange={(e) => onChangeCar2(e.target.value)}
                  className="w-full mt-2 mb-4 px-3.5 py-2.5 rounded-xl bg-[#090c12] border border-white/15 text-sm font-semibold text-white focus:outline-none focus:border-sky-400"
                >
                  {cars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.annee} — {c.shortName} ({c.hp} ch)
                    </option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <span className="block text-slate-400 mb-0.5">Puissance</span>
                    <strong className="font-mono-tabular text-sm text-white">{car2.hp} ch</strong>
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <span className="block text-slate-400 mb-0.5">Masse</span>
                    <strong className="font-mono-tabular text-sm text-white">{car2.massKg} kg</strong>
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <span className="block text-slate-400 mb-0.5">Rapport P/P</span>
                    <strong className="font-mono-tabular text-sm text-sky-400">
                      {(car2.massKg / car2.hp).toFixed(2)} kg/ch
                    </strong>
                  </div>
                  <div className="bg-white/[0.03] border border-white/5 rounded-lg p-2.5">
                    <span className="block text-slate-400 mb-0.5">Transmission</span>
                    <strong className="text-sm text-white">
                      {car2.awd ? 'AWD' : 'RWD'} · {car2.gears} rap.
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col items-center gap-5">
              <div className="flex items-center gap-1 p-1 rounded-xl bg-[#111622] border border-white/10">
                <button
                  type="button"
                  onClick={() => setManualMode(true)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    manualMode
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Boîte Manuelle (Palettes F1 / Clavier)
                </button>
                <button
                  type="button"
                  onClick={() => setManualMode(false)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                    !manualMode
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  Boîte Automatique (Simulation)
                </button>
              </div>

              <button
                type="button"
                onClick={startRace}
                className="inline-flex items-center gap-2.5 px-7 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer shadow-xl"
              >
                <Flag className="w-4 h-4" />
                <span>Lancer la course de Drag Race 3D</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ÉTAPE 2 : ARÈNE DE COURSE 3D */}
      {phase !== 'setup' && (
        <div className="relative flex-1 flex flex-col overflow-hidden">
          <div className="flex items-center gap-5 px-5 py-2.5 bg-[#151a24] border-b-2 border-[#2b3342]">
            <div className="flex-1 flex items-center gap-3">
              <div className="relative flex-1 h-3 rounded-full bg-[#2b313d] border border-[#495264]">
                <div
                  className="absolute top-[28%] w-4 h-2.5 rounded-sm bg-white -translate-x-1/2 -translate-y-1/2 shadow"
                  style={{ left: `${hudP2Pct}%` }}
                  title={car2.shortName}
                />
                <div
                  className="absolute top-[72%] w-4 h-2.5 rounded-sm bg-amber-400 -translate-x-1/2 -translate-y-1/2 shadow z-10"
                  style={{ left: `${hudP1Pct}%` }}
                  title={car1.shortName}
                />
              </div>
              <span className="font-mono-tabular text-xs font-bold text-slate-200 whitespace-nowrap">
                400 m
              </span>
            </div>

            <div className="bg-[#272c34] border-2 border-[#596272] rounded-lg px-2.5 py-1">
              <span className="font-mono-tabular text-lg font-black tracking-wider bg-[#7d897c] text-[#141a15] px-2.5 py-0.5 rounded block">
                {hudTimer}
              </span>
            </div>
          </div>

          {/* Piste 3D Three.js */}
          <div className="relative flex-1 min-h-[220px] bg-[#1a1f28]">
            <div ref={trackMountRef} className="absolute inset-0 w-full h-full" />

            {loading3DCars && (
              <div className="pointer-events-none absolute top-4 right-4 px-3 py-1.5 rounded-lg bg-[#0d1119]/90 border border-amber-400/50 text-xs text-amber-300">
                Préparation des modèles 3D sur la grille...
              </div>
            )}

            {treeStage < 5 && (
              <div className="absolute top-4 left-5 flex flex-col items-center gap-1.5 px-3 py-2.5 rounded-xl bg-[#0d1119]/95 border border-slate-700">
                {[1, 2, 3].map((step) => (
                  <div
                    key={step}
                    className={`w-4 h-4 rounded-full border ${
                      treeStage >= step && treeStage < 4
                        ? 'bg-amber-400 border-amber-300 shadow-[0_0_12px_#f59e0b]'
                        : 'bg-[#2a2415] border-[#554826]'
                    }`}
                  />
                ))}
                <div
                  className={`w-4 h-4 rounded-full border ${
                    treeStage === 4
                      ? 'bg-emerald-400 border-emerald-300 shadow-[0_0_14px_#34d399]'
                      : 'bg-[#16301b] border-[#275e32]'
                  }`}
                />
                <span className="mt-1 font-mono-tabular text-[10px] font-bold tracking-wider text-amber-400">
                  {treeStage === 4 ? 'GO !' : 'PRÊT'}
                </span>
              </div>
            )}

            {shiftBanner && (
              <div
                className="absolute top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 rounded-lg bg-[#0d1119]/95 border-2 text-xs font-bold tracking-wide text-white shadow-lg"
                style={{ borderColor: shiftBanner.color }}
              >
                {shiftBanner.text}
              </div>
            )}
          </div>

          {/* Tableau de bord Cockpit */}
          <div className="h-[205px] bg-gradient-to-b from-[#252930] to-[#14171c] border-t-3 border-[#4d5563] flex items-center justify-center gap-4 sm:gap-5 px-4">
            <button
              type="button"
              onClick={() => shiftPlayer(-1)}
              className="w-20 sm:w-24 h-32 rounded-2xl border-2 border-[#586170] bg-gradient-to-b from-[#434955] to-[#272b33] hover:brightness-110 active:scale-95 text-white flex flex-col items-center justify-center gap-1.5 shadow-lg cursor-pointer transition-transform"
              title="Rétrograder (Flèche bas / Q)"
            >
              <span className="text-2xl text-sky-400">⬇</span>
              <span className="text-[11px] font-bold tracking-wider text-slate-200">RÉTROG.</span>
            </button>

            <div className="w-24 sm:w-28 bg-[#8e9b8b] border-4 border-[#353b45] rounded-xl py-2.5 px-2 text-center text-[#131814]">
              <div className="font-mono-tabular text-3xl font-black leading-none">{hudSpeed}</div>
              <div className="mt-1 text-[11px] font-extrabold tracking-wider">KM/H</div>
            </div>

            <div className="flex flex-col items-center">
              <canvas ref={rpmCanvasRef} width={300} height={175} className="block" />
              <div className="flex items-center gap-3 -mt-3">
                <button
                  type="button"
                  onMouseDown={() => setGasHeld(true)}
                  onMouseUp={() => setGasHeld(false)}
                  onMouseLeave={() => setGasHeld(false)}
                  onTouchStart={(e) => {
                    e.preventDefault();
                    setGasHeld(true);
                  }}
                  onTouchEnd={() => setGasHeld(false)}
                  className={`px-3.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer transition-colors ${
                    gasHeld
                      ? 'bg-amber-400 border-amber-300 text-slate-950'
                      : 'bg-amber-400/15 border-amber-400 text-amber-300'
                  }`}
                >
                  ACCÉLÉRER [Z / W]
                </button>
                <label className="inline-flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoGas}
                    onChange={(e) => setAutoGas(e.target.checked)}
                    className="accent-amber-400"
                  />
                  <span>Auto-Gaz</span>
                </label>
              </div>
            </div>

            <div className="w-24 sm:w-28 bg-[#8e9b8b] border-4 border-[#353b45] rounded-xl py-2.5 px-2 text-center text-[#131814]">
              <div className="font-mono-tabular text-3xl font-black leading-none">{hudGear}</div>
              <div className="mt-1 text-[11px] font-extrabold tracking-wider">VITESSE</div>
            </div>

            <button
              type="button"
              onClick={() => shiftPlayer(1)}
              className="w-20 sm:w-24 h-32 rounded-2xl border-2 border-[#586170] bg-gradient-to-b from-[#434955] to-[#272b33] hover:brightness-110 active:scale-95 text-white flex flex-col items-center justify-center gap-1.5 shadow-lg cursor-pointer transition-transform"
              title="Monter un rapport (Flèche haut / Espace / E)"
            >
              <span className="text-2xl text-sky-400">⬆</span>
              <span className="text-[11px] font-bold tracking-wider text-slate-200">RAPPORT +</span>
            </button>
          </div>

          {results && (
            <div className="absolute inset-0 z-20 flex items-center justify-center p-5 bg-black/80">
              <div className="w-full max-w-2xl rounded-2xl bg-[#111622] border border-amber-400/45 p-7 text-center shadow-2xl">
                <h3 className="font-display text-2xl font-extrabold text-amber-400 mb-1">
                  {results.p1Won ? 'Victoire du joueur' : 'Victoire de l’adversaire'}
                </h3>
                <p className="text-sm text-slate-300 mb-5">
                  {results.p1Won
                    ? `Vous remportez le 400 m avec ${results.margin.toFixed(3)} s d’avance.`
                    : `L’adversaire franchit la ligne avec ${results.margin.toFixed(3)} s d’avance.`}
                </p>

                <div className="overflow-x-auto mb-6">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 text-slate-400 text-xs uppercase">
                        <th className="py-2.5 text-left font-semibold">Télémétrie</th>
                        <th className="py-2.5 text-center font-semibold text-amber-400">
                          {results.p1.name} (Vous)
                        </th>
                        <th className="py-2.5 text-center font-semibold text-sky-400">
                          {results.p2.name} (IA)
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      <tr>
                        <td className="py-2.5 text-left text-slate-300">Temps 400 m (1/4 mile)</td>
                        <td className="py-2.5 font-mono-tabular font-bold text-white">
                          {results.p1.finishTime.toFixed(3)} s
                        </td>
                        <td className="py-2.5 font-mono-tabular font-bold text-white">
                          {results.p2.finishTime.toFixed(3)} s
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 text-left text-slate-300">Vitesse à l’arrivée</td>
                        <td className="py-2.5 font-mono-tabular text-slate-200">
                          {Math.round(results.p1.finishSpeedKmh)} km/h
                        </td>
                        <td className="py-2.5 font-mono-tabular text-slate-200">
                          {Math.round(results.p2.finishSpeedKmh)} km/h
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 text-left text-slate-300">0 – 100 km/h</td>
                        <td className="py-2.5 font-mono-tabular text-slate-200">
                          {results.p1.timeTo100 !== null ? `${results.p1.timeTo100.toFixed(2)} s` : '—'}
                        </td>
                        <td className="py-2.5 font-mono-tabular text-slate-200">
                          {results.p2.timeTo100 !== null ? `${results.p2.timeTo100.toFixed(2)} s` : '—'}
                        </td>
                      </tr>
                      <tr>
                        <td className="py-2.5 text-left text-slate-300">Passages parfaits</td>
                        <td className="py-2.5 font-mono-tabular text-slate-200">
                          {results.p1.perfectShifts}
                        </td>
                        <td className="py-2.5 text-slate-400">Auto</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={startRace}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Revanche</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleBackToSetup}
                    className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-white cursor-pointer transition-colors"
                  >
                    Changer de voitures
                  </button>
                  <button
                    type="button"
                    onClick={handleExit}
                    className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/15 text-xs font-semibold text-white cursor-pointer transition-colors"
                  >
                    Retour au Salon 3D
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
