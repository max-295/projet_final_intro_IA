import React, { useEffect } from 'react';
import { Check, Flag, X } from 'lucide-react';
import { LamborghiniCar } from '../data/lamborghiniCars';
import { LocalCarViewer } from './LocalCarViewer';

interface CarSpecModalProps {
  car: LamborghiniCar | null;
  selectedP1Id: string;
  selectedP2Id: string;
  onClose: () => void;
  onPickP1: (carId: string) => void;
  onPickP2: (carId: string) => void;
  onLaunchDragRace: (carId: string) => void;
}

export const CarSpecModal: React.FC<CarSpecModalProps> = ({
  car,
  selectedP1Id,
  selectedP2Id,
  onClose,
  onPickP1,
  onPickP2,
  onLaunchDragRace
}) => {
  useEffect(() => {
    if (!car) return;
    const handleKey = (e: KeyboardEvent) => {
      if (
        e.key === 'Escape' ||
        e.code === 'KeyE' ||
        e.key === 'e' ||
        e.key === 'E' ||
        e.code === 'Space'
      ) {
        e.preventDefault();
        onClose();
      } else if (e.key === '1') {
        e.preventDefault();
        onPickP1(car.id);
      } else if (e.key === '2') {
        e.preventDefault();
        onPickP2(car.id);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onLaunchDragRace(car.id);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [car, onClose, onPickP1, onPickP2, onLaunchDragRace]);

  if (!car) return null;

  const isP1 = selectedP1Id === car.id;
  const isP2 = selectedP2Id === car.id;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/80"
      role="dialog"
      aria-modal="true"
      aria-labelledby="spec-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-6xl max-h-[92vh] bg-[#0f131d] border border-amber-400/35 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-[1.15fr_1fr] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="absolute top-3.5 right-3.5 z-10 flex items-center gap-2">
          <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/70 border border-amber-400/40 text-amber-300 text-xs font-semibold shadow-inner">
            <span className="text-[10px] uppercase tracking-wider text-amber-400 font-bold">Sortir :</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/20 font-mono text-white text-[11px]">
              Échap
            </kbd>
            <span className="text-slate-400 text-[10px]">ou</span>
            <kbd className="px-1.5 py-0.5 rounded bg-slate-900 border border-white/20 font-mono text-white text-[11px]">
              E
            </kbd>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fiche technique (Échap ou E)"
            title="Fermer la fiche technique (Échap ou E)"
            className="w-9 h-9 rounded-lg bg-slate-900/90 border border-white/15 text-slate-200 hover:bg-amber-500 hover:text-black hover:border-amber-400 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Colonne gauche : Rendu 3D GLB local Three.js avec OrbitControls */}
        <div className="flex flex-col bg-[#07090e] border-b lg:border-b-0 lg:border-r border-white/10">
          <div className="relative flex-1 min-h-[280px] lg:min-h-[460px]">
            <LocalCarViewer car={car} />
          </div>
          <div className="flex items-center justify-between gap-4 px-4 py-2.5 bg-[#0b0e16] border-t border-white/10 text-xs text-slate-400">
            <span>
              Modèle 3D : <strong className="text-slate-200">GLB Haute Définition</strong> · Meshopt
            </span>
            <span className="text-amber-400 font-medium">Glisser pour orbiter 360°</span>
          </div>
        </div>

        {/* Colonne droite : Fiche Technique complète */}
        <div className="flex flex-col p-6 sm:p-7 overflow-y-auto custom-scroll">
          <div className="text-xs font-medium tracking-wide text-amber-400 mb-1.5">
            {car.eraZone} · {car.annee}
          </div>

          <h2
            id="spec-modal-title"
            className="text-2xl sm:text-[1.7rem] font-bold tracking-tight text-white mb-5 pr-8 text-balance"
          >
            {car.modele}
          </h2>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-5">
            <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 mb-1">
                Modèle
              </dt>
              <dd className="text-sm text-slate-100 font-medium">{car.modele}</dd>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 mb-1">
                Année
              </dt>
              <dd className="text-sm text-slate-100 font-mono-tabular font-semibold">{car.annee}</dd>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 mb-1">
                Puissance
              </dt>
              <dd className="text-sm text-slate-100 font-medium">{car.puissance}</dd>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 mb-1">
                Exemplaires produits
              </dt>
              <dd className="text-sm text-slate-100 font-medium">{car.exemplairesProduits}</dd>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 mb-1">
                Moteur
              </dt>
              <dd className="text-sm text-slate-100 font-medium">{car.moteur}</dd>
            </div>

            <div className="bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-2.5">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 mb-1">
                Vitesse max
              </dt>
              <dd className="text-sm text-slate-100 font-mono-tabular font-semibold">{car.vitesseMax}</dd>
            </div>

            <div className="sm:col-span-2 bg-white/[0.03] border border-white/10 rounded-xl px-3.5 py-3">
              <dt className="text-[11px] font-semibold uppercase tracking-wider text-amber-400 mb-1">
                Infos clés
              </dt>
              <dd className="text-sm text-slate-200 leading-relaxed">{car.infosCles}</dd>
            </div>
          </dl>

          <div className="mt-auto pt-4 border-t border-white/10 flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => onPickP1(car.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isP1
                  ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                  : 'bg-slate-800/80 border-white/15 text-slate-200 hover:border-amber-400/60'
              }`}
            >
              {isP1 && <Check className="w-3.5 h-3.5" />}
              <span>{isP1 ? 'Voiture 1 sélectionnée' : 'Choisir en Voiture 1'}</span>
            </button>

            <button
              type="button"
              onClick={() => onPickP2(car.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                isP2
                  ? 'bg-sky-500/20 border-sky-400 text-sky-300'
                  : 'bg-slate-800/80 border-white/15 text-slate-200 hover:border-sky-400/60'
              }`}
            >
              {isP2 && <Check className="w-3.5 h-3.5" />}
              <span>{isP2 ? 'Voiture 2 sélectionnée' : 'Choisir en Voiture 2'}</span>
            </button>

            <button
              type="button"
              onClick={() => onLaunchDragRace(car.id)}
              className="ml-auto inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold bg-amber-400 text-slate-950 hover:bg-amber-300 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>Tester en Drag Race</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
