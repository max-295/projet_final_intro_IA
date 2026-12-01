export type QualityPreset = 'eco' | 'standard' | 'ultra';

export interface QualityProfile {
  id: QualityPreset;
  label: string;
  badge: string;
  summary: string;
  maxPixelRatio: number;
  shadows: boolean;
  shadowMapSize: number;
  maxAnisotropy: number;
  lowResTextures: boolean;
  postProcessing: boolean;
  envIntensity: number;
  toneMappingExposure: number;
  fogDensity: number;
  carVisibilityDistance: number;
  turntableRotateDistance: number;
}

export const QUALITY_PROFILES: Record<QualityPreset, QualityProfile> = {
  eco: {
    id: 'eco',
    label: 'Eco',
    badge: 'Économie',
    summary: 'Toute la portée du salon, sans HDR ni ombres portées, sans anisotropie (1×)',
    maxPixelRatio: 1,
    shadows: false,
    shadowMapSize: 512,
    maxAnisotropy: 1,
    lowResTextures: false,
    postProcessing: false,
    envIntensity: 0.78,
    toneMappingExposure: 1.0,
    fogDensity: 0.0085,
    carVisibilityDistance: 220,
    turntableRotateDistance: 50
  },
  standard: {
    id: 'standard',
    label: 'Standard',
    badge: 'Équilibré',
    summary: 'Toute la portée du salon, ombres légères 512px, sans anisotropie (1×) · Rendu HDR',
    maxPixelRatio: 1.5,
    shadows: true,
    shadowMapSize: 512,
    maxAnisotropy: 1,
    lowResTextures: false,
    postProcessing: true,
    envIntensity: 1.0,
    toneMappingExposure: 1.15,
    fogDensity: 0.0085,
    carVisibilityDistance: 220,
    turntableRotateDistance: 80
  },
  ultra: {
    id: 'ultra',
    label: 'Ultra',
    badge: 'Qualité Max',
    summary: 'Toute la portée, ombres HD 2048px, filtrage anisotrope 8×, rendu HDR',
    maxPixelRatio: 2,
    shadows: true,
    shadowMapSize: 2048,
    maxAnisotropy: 8,
    lowResTextures: false,
    postProcessing: true,
    envIntensity: 1.25,
    toneMappingExposure: 1.22,
    fogDensity: 0.0085,
    carVisibilityDistance: 220,
    turntableRotateDistance: 220
  }
};

export const QUALITY_PRESET_ORDER: QualityPreset[] = ['eco', 'standard', 'ultra'];

const STORAGE_KEY = 'lamborghini_museum_quality_v1';

export function getInitialQualityPreset(isSoftwareGl = false): QualityPreset {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === 'eco' || saved === 'standard' || saved === 'ultra') {
      return saved;
    }
  } catch {
    // ignore storage errors
  }
  return isSoftwareGl ? 'eco' : 'standard';
}

export function saveQualityPreset(preset: QualityPreset): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, preset);
  } catch {
    // ignore storage errors
  }
}
