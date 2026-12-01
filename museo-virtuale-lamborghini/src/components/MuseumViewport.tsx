import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  Flag,
  HelpCircle,
  LayoutGrid,
  MousePointerClick,
  SlidersHorizontal,
  X
} from 'lucide-react';
import {
  LamborghiniCar,
  SKETCHFAB_COLLECTION_URL
} from '../data/lamborghiniCars';
import { CarModelStatusInfo, ModelLoadStatus } from '../engine/modelLoader';
import { HoverTarget, MuseumSceneController } from '../engine/museumScene';
import {
  getInitialQualityPreset,
  QUALITY_PRESET_ORDER,
  QUALITY_PROFILES,
  QualityPreset
} from '../engine/qualitySettings';

interface MuseumViewportProps {
  cars: LamborghiniCar[];
  paused: boolean;
  modelStatusMap: Record<string, CarModelStatusInfo>;
  onSelectCar: (car: LamborghiniCar) => void;
  onEnterDragRace: () => void;
  onModelStatusChange: (carId: string, status: ModelLoadStatus, error?: string) => void;
  controllerRef: React.MutableRefObject<MuseumSceneController | null>;
}

export const MuseumViewport: React.FC<MuseumViewportProps> = ({
  cars,
  paused,
  modelStatusMap,
  onSelectCar,
  onEnterDragRace,
  onModelStatusChange,
  controllerRef
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const callbacksRef = useRef({
    onSelectCar,
    onEnterDragRace,
    onModelStatusChange
  });
  callbacksRef.current = {
    onSelectCar,
    onEnterDragRace,
    onModelStatusChange
  };

  const [showStartOverlay, setShowStartOverlay] = useState(true);
  const [showCatalog, setShowCatalog] = useState(false);
  const [showGraphicsMenu, setShowGraphicsMenu] = useState(false);
  const [qualityPreset, setQualityPreset] = useState<QualityPreset>(() =>
    getInitialQualityPreset(false)
  );
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [zoneName, setZoneName] = useState('Allée Centrale · Salon de l’Auto');
  const [hoverTarget, setHoverTarget] = useState<HoverTarget>(null);
  const [isLocked, setIsLocked] = useState(false);
  const [contextLost, setContextLost] = useState(false);

  const loadedCount = cars.filter((c) => modelStatusMap[c.id]?.status === 'ready').length;

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const controller = new MuseumSceneController(container, cars, {
      onSelectCar: (car) => callbacksRef.current.onSelectCar(car),
      onEnterDragRace: () => callbacksRef.current.onEnterDragRace(),
      onHoverChange: (target) => setHoverTarget(target),
      onZoneChange: (zone) => setZoneName(zone),
      onLockChange: (locked) => setIsLocked(locked),
      onContextLost: (lost) => setContextLost(lost),
      onModelStatusChange: (carId, status, err) =>
        callbacksRef.current.onModelStatusChange(carId, status, err),
      onQualityChange: (preset) => setQualityPreset(preset)
    });

    controllerRef.current = controller;
    setQualityPreset(controller.getQualityPreset());

    return () => {
      controller.dispose();
      controllerRef.current = null;
    };
  }, [cars, controllerRef]);

  useEffect(() => {
    const ctrl = controllerRef.current;
    if (!ctrl) return;
    ctrl.setPaused(paused || showStartOverlay);
  }, [paused, showStartOverlay, controllerRef]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.code === 'KeyH' && !showStartOverlay && !paused) {
        setDockCollapsed((prev) => {
          const next = !prev;
          if (next) setShowGraphicsMenu(false);
          return next;
        });
      } else if (e.code === 'Escape') {
        setShowGraphicsMenu(false);
        setShowCatalog(false);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [showStartOverlay, paused]);

  const handleEnterMuseum = () => {
    setShowStartOverlay(false);
    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.setPaused(false);
      ctrl.requestPointerLock();
    }
  };

  const handleTeleportToCar = (car: LamborghiniCar) => {
    setShowCatalog(false);
    setShowGraphicsMenu(false);
    setShowStartOverlay(false);
    const ctrl = controllerRef.current;
    if (ctrl) {
      ctrl.teleportToCar(car);
    }
    onSelectCar(car);
  };

  const handleSelectQuality = (preset: QualityPreset) => {
    setQualityPreset(preset);
    controllerRef.current?.setQualityPreset(preset);
  };

  return (
    <div className="relative w-full h-full overflow-hidden bg-[#090b10]">
      {/* Conteneur WebGL isolé */}
      <div ref={mountRef} className="absolute inset-0 w-full h-full" />

      {/* Fallback si le contexte WebGL est perdu */}
      {contextLost && (
        <div className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-[#090b10] p-6 text-center">
          <h2 className="text-xl font-bold text-white mb-2">Contexte 3D interrompu</h2>
          <p className="text-sm text-slate-400 max-w-md mb-4">
            Le rendu WebGL a été suspendu par votre navigateur. Rechargez la vue ou utilisez le catalogue pour inspecter les modèles 3D.
          </p>
          <button
            type="button"
            onClick={() => setShowCatalog(true)}
            className="px-4 py-2 rounded-lg bg-amber-400 text-slate-950 font-semibold text-sm cursor-pointer"
          >
            Ouvrir le catalogue
          </button>
        </div>
      )}

      {/* En-tête minimaliste en haut à gauche */}
      <div className="pointer-events-none absolute top-4 left-5 z-10 flex flex-col gap-0.5">
        <div className="flex items-center gap-2.5">
          <span className="font-display text-sm font-bold tracking-[0.18em] text-amber-400 uppercase">
            Museo Lamborghini
          </span>
          <span className="text-slate-500 text-xs" aria-hidden="true">·</span>
          <span className="text-xs font-medium text-slate-200">{zoneName}</span>
          <span className="text-slate-500 text-xs" aria-hidden="true">·</span>
          <span className="text-xs font-mono-tabular text-slate-300">
            {loadedCount}/{cars.length} modèles 3D
          </span>
        </div>
      </div>

      {/* Viseur FPS central */}
      {!showStartOverlay && !paused && (
        <div
          className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-10"
          aria-hidden="true"
        >
          <div
            className={`w-1.5 h-1.5 rounded-full transition-transform duration-150 ${
              hoverTarget ? 'bg-amber-400 scale-150' : 'bg-white/85'
            }`}
          />
          <div
            className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border transition-all duration-150 ${
              hoverTarget ? 'border-amber-400 scale-125' : 'border-white/30 scale-90'
            }`}
          />
        </div>
      )}

      {/* Info-bulle d'interaction au survol d'une voiture ou du portail */}
      {!showStartOverlay && !paused && hoverTarget && (
        <div className="pointer-events-none absolute top-[calc(50%+26px)] left-1/2 -translate-x-1/2 z-10 flex items-center gap-2.5 px-3.5 py-1.5 rounded-lg bg-[#0d111a]/95 border border-amber-400/70 text-xs shadow-lg">
          <span className="font-mono-tabular font-bold text-amber-400">CLIC / E</span>
          <span className="text-slate-100 font-medium whitespace-nowrap">
            {hoverTarget.type === 'car'
              ? `Fiche & Modèle 3D : ${hoverTarget.car.shortName}`
              : 'Entrer dans la Salle Drag Race (400 m)'}
          </span>
        </div>
      )}

      {/* Dock de contrôle unifié en bas au centre */}
      {!showStartOverlay && !paused && (
        <div
          className={`absolute bottom-5 left-1/2 -translate-x-1/2 z-20 flex flex-col items-center transition-transform duration-200 ${
            dockCollapsed ? 'translate-y-[calc(100%-30px)]' : 'translate-y-0'
          }`}
        >
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-t-lg bg-[#0f131d]/95 border border-b-0 border-white/15 text-[11px] font-medium text-slate-300 hover:text-amber-400 cursor-pointer"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>Afficher les contrôles</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Masquer (H)</span>
              </>
            )}
          </button>

          <div className="flex flex-wrap items-center justify-center gap-2 px-3 py-2 rounded-xl bg-[#0f131d]/95 border border-white/15 shadow-2xl">
            <button
              type="button"
              onClick={() => {
                controllerRef.current?.releasePointerLock();
                setShowGraphicsMenu(false);
                setShowCatalog((v) => !v);
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <LayoutGrid className="w-3.5 h-3.5 text-amber-400" />
              <span>Catalogue ({cars.length})</span>
            </button>

            <button
              type="button"
              onClick={() => {
                controllerRef.current?.releasePointerLock();
                setShowCatalog(false);
                setShowGraphicsMenu((v) => !v);
              }}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                showGraphicsMenu
                  ? 'bg-amber-400/15 border-amber-400/60 text-amber-300'
                  : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/10 text-slate-100'
              }`}
              title="Paramètres Graphiques (Eco, Standard, Ultra)"
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-amber-400" />
              <span>Graphismes · {QUALITY_PROFILES[qualityPreset].label}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                controllerRef.current?.releasePointerLock();
                setShowGraphicsMenu(false);
                onEnterDragRace();
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Salle Drag Race</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isLocked) {
                  controllerRef.current?.releasePointerLock();
                } else {
                  controllerRef.current?.requestPointerLock();
                }
              }}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-medium bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-200 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              title="Activer ou libérer la visée souris libre"
            >
              <MousePointerClick className="w-3.5 h-3.5 text-sky-400" />
              <span>{isLocked ? 'Souris libre (Échap)' : 'Activer visée FPS'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                controllerRef.current?.releasePointerLock();
                setShowGraphicsMenu(false);
                setShowStartOverlay(true);
              }}
              className="inline-flex items-center justify-center w-9 h-8 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-slate-300 hover:text-white transition-colors cursor-pointer shrink-0"
              title="Commandes et infos"
              aria-label="Commandes et infos"
            >
              <HelpCircle className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Menu flottant Paramètres Graphiques */}
      {!showStartOverlay && !paused && !dockCollapsed && showGraphicsMenu && (
        <section
          aria-label="Paramètres Graphiques"
          className="absolute bottom-24 left-1/2 -translate-x-1/2 z-30 w-[min(460px,92vw)] rounded-2xl bg-[#0e121b]/98 border border-white/15 shadow-2xl overflow-hidden"
        >
          <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              <div>
                <h3 className="font-display text-sm font-bold tracking-wide text-white">
                  Paramètres Graphiques
                </h3>
                <p className="text-[11px] text-slate-400">
                  Qualité temps réel du WebGLRenderer &amp; de la Scène 3D
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setShowGraphicsMenu(false)}
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="Fermer les paramètres graphiques"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 flex flex-col gap-2">
            {QUALITY_PRESET_ORDER.map((presetId) => {
              const profile = QUALITY_PROFILES[presetId];
              const isActive = qualityPreset === presetId;

              return (
                <button
                  key={presetId}
                  type="button"
                  onClick={() => handleSelectQuality(presetId)}
                  className={`w-full text-left flex items-start justify-between gap-3 px-3.5 py-2.5 rounded-xl border transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-amber-400/12 border-amber-400/70'
                      : 'bg-white/[0.03] hover:bg-white/[0.06] border-white/10'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-sm font-bold ${
                          isActive ? 'text-amber-300' : 'text-slate-100'
                        }`}
                      >
                        {profile.label}
                      </span>
                      <span className="text-[11px] font-medium text-slate-400">
                        {profile.badge}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 mt-0.5 leading-snug">
                      {profile.summary}
                    </p>
                    <div className="font-mono-tabular text-[11px] text-slate-400 mt-1">
                      DPR max {profile.maxPixelRatio}× · Anisotropie {profile.maxAnisotropy}× ·{' '}
                      {profile.shadows ? `Ombres ${profile.shadowMapSize}px` : 'Sans ombres'} ·{' '}
                      {profile.postProcessing ? 'Rendu HDR' : 'Sans HDR'}
                    </div>
                  </div>
                  <div
                    className={`mt-0.5 w-5 h-5 rounded-md border flex items-center justify-center shrink-0 ${
                      isActive
                        ? 'bg-amber-400 border-amber-300 text-slate-950'
                        : 'border-white/20 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5" />
                  </div>
                </button>
              );
            })}
          </div>
        </section>
      )}

      {/* Tiroir Catalogue rapide */}
      {showCatalog && (
        <aside className="absolute top-4 right-4 bottom-4 w-80 sm:w-96 z-30 flex flex-col rounded-2xl bg-[#0e121b]/98 border border-white/15 shadow-2xl overflow-hidden">
          <div className="flex items-center justify-between px-4 py-3.5 border-b border-white/10">
            <div>
              <h3 className="font-display text-sm font-bold tracking-wide text-white">
                Modèles exposés
              </h3>
              <p className="text-xs text-slate-400">
                Téléportation directe vers un podium
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCatalog(false)}
              className="w-8 h-8 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 flex items-center justify-center cursor-pointer"
              aria-label="Fermer le catalogue"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto custom-scroll p-3 flex flex-col gap-2">
            {cars.map((car) => {
              const status = modelStatusMap[car.id]?.status ?? 'queued';
              const statusLabel =
                status === 'ready'
                  ? '3D actif'
                  : status === 'loading'
                  ? 'Chargement 3D...'
                  : status === 'error'
                  ? 'Indisponible'
                  : 'En attente 3D';

              return (
                <button
                  key={car.id}
                  type="button"
                  onClick={() => handleTeleportToCar(car)}
                  className="w-full text-left flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-white/[0.03] hover:bg-amber-400/10 border border-white/5 hover:border-amber-400/40 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-slate-100 truncate">
                      {car.shortName}
                    </div>
                    <div className="text-xs text-slate-400 truncate">
                      {car.annee} · {statusLabel}
                    </div>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-amber-400 shrink-0">
                    {car.hp} ch
                  </span>
                </button>
              );
            })}
          </div>
        </aside>
      )}

      {/* Écran d'accueil du Salon de l'Auto */}
      {showStartOverlay && (
        <div className="absolute inset-0 z-30 flex items-center justify-center p-5 bg-[#07090e]/80">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0f131d] border border-amber-400/35 p-7 sm:p-9 shadow-2xl">
            <div className="flex items-center gap-2 text-xs font-semibold tracking-widest text-amber-400 uppercase mb-2">
              <Compass className="w-4 h-4" />
              <span>Exposition interactive 3D · Sant’Agata Bolognese</span>
            </div>

            <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white mb-3 text-balance">
              Musée Virtuel Lamborghini
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed mb-6">
              Déambulez à la première personne dans le salon de l’auto regroupant les <strong className="text-white">{cars.length} Lamborghini</strong> de l’exposition avec leurs véritables modèles 3D, consultez leurs fiches techniques, puis affrontez deux voitures en Drag Race sur 400 mètres.
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 mb-7">
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3">
                <div className="font-mono-tabular text-xs font-bold text-amber-400 mb-0.5">
                  Z Q S D / W A S D
                </div>
                <div className="text-xs text-slate-400">Se déplacer (ou flèches)</div>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3">
                <div className="font-mono-tabular text-xs font-bold text-amber-400 mb-0.5">
                  Souris / Glisser
                </div>
                <div className="text-xs text-slate-400">Regarder autour</div>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3">
                <div className="font-mono-tabular text-xs font-bold text-amber-400 mb-0.5">
                  Clic ou E
                </div>
                <div className="text-xs text-slate-400">Fiche technique &amp; 3D</div>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3">
                <div className="font-mono-tabular text-xs font-bold text-amber-400 mb-0.5">
                  Shift
                </div>
                <div className="text-xs text-slate-400">Accélérer le pas</div>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3">
                <div className="font-mono-tabular text-xs font-bold text-amber-400 mb-0.5">
                  Portail du fond
                </div>
                <div className="text-xs text-slate-400">Salle Drag Race 400 m</div>
              </div>
              <div className="bg-white/[0.03] border border-white/10 rounded-xl p-3">
                <div className="font-mono-tabular text-xs font-bold text-amber-400 mb-0.5">
                  Échap
                </div>
                <div className="text-xs text-slate-400">Libérer le curseur</div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleEnterMuseum}
                className="px-6 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-display font-bold text-sm tracking-wide transition-colors cursor-pointer shadow-lg"
              >
                Entrer dans le Salon 3D
              </button>

              <a
                href={SKETCHFAB_COLLECTION_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-amber-400 transition-colors"
              >
                <span>Collection Sketchfab</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
