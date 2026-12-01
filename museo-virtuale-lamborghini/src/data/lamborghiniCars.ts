export type BodyStyle = 'countach' | 'murcielago' | 'stealth' | 'modernV12' | 'huracan';

export interface LamborghiniCar {
  id: string;
  modele: string;
  shortName: string;
  annee: number;
  puissance: string;
  exemplairesProduits: string;
  moteur: string;
  vitesseMax: string;
  infosCles: string;
  eraZone: string;
  sketchfabId: string;
  sketchfabUrl: string;
  modelFile: string;
  color: string;
  accentColor: string;
  caliperColor: string;
  bodyStyle: BodyStyle;
  hasWing: boolean;
  standZone: number;
  // Paramètres physiques pour le simulateur Drag Race 400m
  hp: number;
  massKg: number;
  topSpeedKmh: number;
  awd: boolean;
  gears: number;
  redlineRpm: number;
  cd: number;
}

export interface ExhibitionZone {
  id: number;
  name: string;
  title: string;
  subtitle: string;
  x: number;
  z: number;
  color: number;
  hex: string;
}

export const SKETCHFAB_COLLECTION_URL =
  'https://sketchfab.com/ddiaz-design/collections/lamborghini-base-models-8b38b8a6578f4fabb302e605a1ba6e53';

export const EXHIBITION_ZONES: ExhibitionZone[] = [
  {
    id: 0,
    name: 'Zone Icônes Classiques',
    title: 'ICÔNES V12 CLASSIQUES',
    subtitle: '1971 – 1978 · Miura SV & Countach',
    x: -16.5,
    z: 33,
    color: 0x164ea8,
    hex: '#2563eb'
  },
  {
    id: 1,
    name: 'Zone Lignée Diablo SV',
    title: 'LIGNÉE DIABLO SV',
    subtitle: '1997 – 1999 · V12 Propulsion',
    x: 16.5,
    z: 33,
    color: 0x991b1b,
    hex: '#dc2626'
  },
  {
    id: 2,
    name: 'Zone Murciélago & Reventón',
    title: 'MURCIÉLAGO & REVENTÓN',
    subtitle: '2007 – 2010 · Bizzarrini V12 6,5 L',
    x: -16.5,
    z: 11,
    color: 0xb47b00,
    hex: '#d97706'
  },
  {
    id: 3,
    name: 'Zone Lignée Gallardo V10',
    title: 'LIGNÉE GALLARDO V10',
    subtitle: '2010 – 2011 · Série, Superleggera & GT3',
    x: 16.5,
    z: 11,
    color: 0x0f766e,
    hex: '#0d9488'
  },
  {
    id: 4,
    name: 'Zone Patrol & Concepts',
    title: 'INTERCEPTION & CONCEPTS',
    subtitle: '2010 – 2014 · Patrol, Egoista & Asterion',
    x: -16.5,
    z: -11,
    color: 0x1d4ed8,
    hex: '#3b82f6'
  },
  {
    id: 5,
    name: 'Zone Séries Few-Off',
    title: 'SÉRIES FEW-OFF & ONE-OFF',
    subtitle: '2012 – 2019 · Sesto Elemento, Veneno, Centenario & SC18',
    x: 16.5,
    z: -11,
    color: 0x6d28d9,
    hex: '#8b5cf6'
  },
  {
    id: 6,
    name: 'Zone Huracán & Invencible',
    title: 'HURACÁN & INVENCIBLE',
    subtitle: '2019 – 2024 · EVO, Invencible & Sterrato',
    x: -16.5,
    z: -33,
    color: 0x047857,
    hex: '#10b981'
  },
  {
    id: 7,
    name: 'Zone Préparations Tuner',
    title: 'VORSTEINER & LIBERTY WALK',
    subtitle: '2013 – 2024 · Aéro Carbone & Widebody',
    x: 16.5,
    z: -33,
    color: 0xbe123c,
    hex: '#f43f5e'
  }
];

export const LAMBORGHINI_CARS: LamborghiniCar[] = [
  // ZONE 0 — Icônes Classiques (1971–1978)
  {
    id: '1971-lamborghini-miura-sv',
    modele: 'Lamborghini Miura P400 SV',
    shortName: 'Miura SV',
    annee: 1971,
    puissance: '385 ch (283 kW)',
    exemplairesProduits: '150 exemplaires',
    moteur: 'V12 atmosphérique transversal 3,9 L (3 929 cm³)',
    vitesseMax: '290 km/h',
    infosCles:
      'Ultime et plus aboutie des Miura, dessinée par Marcello Gandini chez Bertone. Elle supprime les « cils » autour des phares, élargit les ailes arrière et sépare la lubrification moteur/boîte.',
    eraZone: 'Zone Icônes Classiques',
    sketchfabId: '6f6a421c3c6e4454aa625072d454edab',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/1971-lamborghini-miura-sv-6f6a421c3c6e4454aa625072d454edab',
    modelFile: '/assets/glb/1971-lamborghini-miura-sv.glb',
    color: '#ff6a00',
    accentColor: '#d4af37',
    caliperColor: '#eab308',
    bodyStyle: 'countach',
    hasWing: false,
    standZone: 0,
    hp: 385,
    massKg: 1245,
    topSpeedKmh: 290,
    awd: false,
    gears: 5,
    redlineRpm: 7850,
    cd: 0.38
  },
  {
    id: '1974-lamborghini-countach-lp400',
    modele: 'Lamborghini Countach LP400 « Periscopio »',
    shortName: 'Countach LP400',
    annee: 1974,
    puissance: '375 ch (276 kW)',
    exemplairesProduits: '150 exemplaires',
    moteur: 'V12 atmosphérique longitudinal 3,9 L (3 929 cm³)',
    vitesseMax: '309 km/h',
    infosCles:
      'Surnommée « Periscopio » pour la fente périscopique de son pavillon, la première Countach de série révolutionne l’automobile avec sa silhouette en coin et ses portes en élytre.',
    eraZone: 'Zone Icônes Classiques',
    sketchfabId: '537038febb42411d9477c231c7ed7e8a',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/1974-lamborghini-countach-lp400-537038febb42411d9477c231c7ed7e8a',
    modelFile: '/assets/glb/1974-lamborghini-countach-lp400.glb',
    color: '#facc15',
    accentColor: '#18181b',
    caliperColor: '#eab308',
    bodyStyle: 'countach',
    hasWing: false,
    standZone: 0,
    hp: 375,
    massKg: 1200,
    topSpeedKmh: 309,
    awd: false,
    gears: 5,
    redlineRpm: 8000,
    cd: 0.39
  },
  {
    id: '1978-lamborghini-countach-lp400s',
    modele: 'Lamborghini Countach LP400S',
    shortName: 'Countach LP400S',
    annee: 1978,
    puissance: '375 ch (276 kW)',
    exemplairesProduits: '237 exemplaires',
    moteur: 'V12 atmosphérique longitudinal 3,9 L (3 929 cm³)',
    vitesseMax: '292 km/h',
    infosCles:
      'Élargie pour accueillir d’immenses pneus Pirelli P7 et un aileron arrière en V iconique, la LP400S transforme le prototype futuriste de Gandini en légende des années 1980.',
    eraZone: 'Zone Icônes Classiques',
    sketchfabId: '7bb3704a15a84ce4a9d704ee393d3e20',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/1978-lamborghini-countach-lp400s-7bb3704a15a84ce4a9d704ee393d3e20',
    modelFile: '/assets/glb/1978-lamborghini-countach-lp400s.glb',
    color: '#ef4444',
    accentColor: '#1a1d24',
    caliperColor: '#eab308',
    bodyStyle: 'countach',
    hasWing: true,
    standZone: 0,
    hp: 375,
    massKg: 1380,
    topSpeedKmh: 292,
    awd: false,
    gears: 5,
    redlineRpm: 8000,
    cd: 0.42
  },

  // ZONE 1 — Lignée Diablo SV (1997–1999)
  {
    id: '1997-lamborghini-diablo-sv-coupe',
    modele: 'Lamborghini Diablo SV Coupé (1997)',
    shortName: 'Diablo SV Coupé 97',
    annee: 1997,
    puissance: '510 ch (375 kW)',
    exemplairesProduits: '~346 exemplaires (série SV 1995–1999)',
    moteur: 'V12 atmosphérique 5,7 L (48 soupapes)',
    vitesseMax: '320 km/h',
    infosCles:
      'Super Veloce propulsion plus légère et brute que la Diablo VT intégrale, dotée de phares escamotables, d’une double prise d’air de toit et d’un aileron arrière réglable.',
    eraZone: 'Zone Lignée Diablo SV',
    sketchfabId: 'b06735e4612347b782200815d8215edb',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/1997-lamborghini-diablo-sv-coupe-b06735e4612347b782200815d8215edb',
    modelFile: '/assets/glb/1997-lamborghini-diablo-sv-coupe.glb',
    color: '#f5b800',
    accentColor: '#111827',
    caliperColor: '#ef4444',
    bodyStyle: 'murcielago',
    hasWing: true,
    standZone: 1,
    hp: 510,
    massKg: 1530,
    topSpeedKmh: 320,
    awd: false,
    gears: 5,
    redlineRpm: 7100,
    cd: 0.33
  },
  {
    id: '1998-lamborghini-diablo-sv',
    modele: 'Lamborghini Diablo SV (1998)',
    shortName: 'Diablo SV 98',
    annee: 1998,
    puissance: '520 ch (382 kW)',
    exemplairesProduits: '~346 exemplaires (série SV 1995–1999)',
    moteur: 'V12 atmosphérique 5,7 L (5 707 cm³)',
    vitesseMax: '325 km/h',
    infosCles:
      'Dernier millésime à phares escamotables de la Diablo SV, associant boîte manuelle 5 vitesses à grille ouverte, propulsion pure et freinage majoré.',
    eraZone: 'Zone Lignée Diablo SV',
    sketchfabId: 'dfaa715e5c694827856897133efeb6be',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/1998-lamborghini-diablo-sv-dfaa715e5c694827856897133efeb6be',
    modelFile: '/assets/glb/1998-lamborghini-diablo-sv.glb',
    color: '#2563eb',
    accentColor: '#0f172a',
    caliperColor: '#f59e0b',
    bodyStyle: 'murcielago',
    hasWing: true,
    standZone: 1,
    hp: 520,
    massKg: 1530,
    topSpeedKmh: 325,
    awd: false,
    gears: 5,
    redlineRpm: 7200,
    cd: 0.33
  },
  {
    id: '1999-lamborghini-diablo-sv',
    modele: 'Lamborghini Diablo SV (Facelift 1999)',
    shortName: 'Diablo SV 99',
    annee: 1999,
    puissance: '530 ch (390 kW)',
    exemplairesProduits: '~346 exemplaires (série SV 1995–1999)',
    moteur: 'V12 atmosphérique 5,7 L à calage variable VVT',
    vitesseMax: '330 km/h',
    infosCles:
      'Restylage de fin de carrière : phares fixes carénés sous verre, distribution variable portée à 530 ch, freins Brembo renforcés et habitacle entièrement redessiné.',
    eraZone: 'Zone Lignée Diablo SV',
    sketchfabId: 'c48042b9562a4b3b95fde8eed384639a',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/1999-lamborghini-diablo-sv-c48042b9562a4b3b95fde8eed384639a',
    modelFile: '/assets/glb/1999-lamborghini-diablo-sv.glb',
    color: '#f97316',
    accentColor: '#18181b',
    caliperColor: '#ef4444',
    bodyStyle: 'murcielago',
    hasWing: true,
    standZone: 1,
    hp: 530,
    massKg: 1530,
    topSpeedKmh: 330,
    awd: false,
    gears: 5,
    redlineRpm: 7300,
    cd: 0.32
  },

  // ZONE 2 — Murciélago & Reventón (2007–2010)
  {
    id: '2007-lamborghini-murcielago-lp640',
    modele: 'Lamborghini Murciélago LP640',
    shortName: 'Murciélago LP640',
    annee: 2007,
    puissance: '640 ch (471 kW)',
    exemplairesProduits: '~1 253 exemplaires',
    moteur: 'V12 atmosphérique 6,5 L (Longitudinale Posteriore)',
    vitesseMax: '340 km/h',
    infosCles:
      'Premier modèle de l’ère moderne à porter la nomenclature LP. Dessinée par Luc Donckerwolke, elle adopte un échappement central unique et des freins carbone-céramique.',
    eraZone: 'Zone Murciélago & Reventón',
    sketchfabId: 'c50673de18774a80ae281ed995fe1388',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2007-lamborghini-murcielago-lp640-c50673de18774a80ae281ed995fe1388',
    modelFile: '/assets/glb/2007-lamborghini-murcielago-lp640.glb',
    color: '#ff5a00',
    accentColor: '#151821',
    caliperColor: '#ff5a00',
    bodyStyle: 'murcielago',
    hasWing: false,
    standZone: 2,
    hp: 640,
    massKg: 1665,
    topSpeedKmh: 340,
    awd: true,
    gears: 6,
    redlineRpm: 8200,
    cd: 0.36
  },
  {
    id: '2008-lamborghini-reventon',
    modele: 'Lamborghini Reventón',
    shortName: 'Reventón',
    annee: 2008,
    puissance: '650 ch (478 kW)',
    exemplairesProduits: '20 exemplaires (+ 1 prototype musée)',
    moteur: 'V12 atmosphérique 6,5 L',
    vitesseMax: '340 km/h',
    infosCles:
      'Première série ultra-limitée (« Few-Off ») inspirée du chasseur furtif F-22 Raptor, dotée d’une carrosserie carbone gris mat et d’un combiné d’instrumentation aéronautique.',
    eraZone: 'Zone Murciélago & Reventón',
    sketchfabId: '0269b1057e224f7c85de8bafc43500bb',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2008-lamborghini-reventon-0269b1057e224f7c85de8bafc43500bb',
    modelFile: '/assets/glb/2008-lamborghini-reventon.glb',
    color: '#5a6069',
    accentColor: '#14171c',
    caliperColor: '#ef4444',
    bodyStyle: 'stealth',
    hasWing: false,
    standZone: 2,
    hp: 650,
    massKg: 1665,
    topSpeedKmh: 340,
    awd: true,
    gears: 6,
    redlineRpm: 8200,
    cd: 0.34
  },
  {
    id: '2010-lamborghini-reventon-roadster',
    modele: 'Lamborghini Reventón Roadster',
    shortName: 'Reventón Roadster',
    annee: 2010,
    puissance: '670 ch (493 kW)',
    exemplairesProduits: '15 exemplaires',
    moteur: 'V12 atmosphérique 6,5 L (issu de la LP670-4 SV)',
    vitesseMax: '330 km/h',
    infosCles:
      'Déclinaison découvrable encore plus exclusive que le coupé, animée par le V12 de 670 ch de la Murciélago SV avec arceaux déployables et jantes à ailettes carbone.',
    eraZone: 'Zone Murciélago & Reventón',
    sketchfabId: '584d419964384f5897a85e8742d1431a',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2010-lamborghini-reventon-roadster-584d419964384f5897a85e8742d1431a',
    modelFile: '/assets/glb/2010-lamborghini-reventon-roadster.glb',
    color: '#71717a',
    accentColor: '#18181b',
    caliperColor: '#ef4444',
    bodyStyle: 'stealth',
    hasWing: false,
    standZone: 2,
    hp: 670,
    massKg: 1690,
    topSpeedKmh: 330,
    awd: true,
    gears: 6,
    redlineRpm: 8400,
    cd: 0.36
  },

  // ZONE 3 — Lignée Gallardo V10 (2010–2011)
  {
    id: '2010-lamborghini-gallardo-lp550-2',
    modele: 'Lamborghini Gallardo LP550-2',
    shortName: 'Gallardo LP550-2',
    annee: 2010,
    puissance: '550 ch (405 kW)',
    exemplairesProduits: '250 éditions Balboni + série LP550-2',
    moteur: 'V10 atmosphérique 5,2 L (propulsion RWD)',
    vitesseMax: '320 km/h',
    infosCles:
      'Mise au point avec le pilote d’essai Valentino Balboni, elle délaisse la transmission intégrale au profit de la propulsion pure, gagnant 30 kg et une agilité remarquable.',
    eraZone: 'Zone Lignée Gallardo V10',
    sketchfabId: 'c8d5ecb9b24e4c94b066194645c3cf71',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2010-lamborghini-gallardo-lp550-2-c8d5ecb9b24e4c94b066194645c3cf71',
    modelFile: '/assets/glb/2010-lamborghini-gallardo-lp550-2.glb',
    color: '#10b981',
    accentColor: '#f8fafc',
    caliperColor: '#f97316',
    bodyStyle: 'huracan',
    hasWing: false,
    standZone: 3,
    hp: 550,
    massKg: 1480,
    topSpeedKmh: 320,
    awd: false,
    gears: 6,
    redlineRpm: 8000,
    cd: 0.33
  },
  {
    id: '2011-lamborghini-gallardo-lp570-4-superleggera',
    modele: 'Lamborghini Gallardo LP570-4 Superleggera',
    shortName: 'Gallardo Superleggera',
    annee: 2011,
    puissance: '570 ch (419 kW)',
    exemplairesProduits: '~618 exemplaires (coupé Superleggera)',
    moteur: 'V10 atmosphérique 5,2 L',
    vitesseMax: '325 km/h',
    infosCles:
      'Allégée de 70 kg grâce au carbone et au polycarbonate, la Superleggera atteint 0–100 km/h en 3,4 s avec une rigidité accrue et un kit aérodynamique affûté.',
    eraZone: 'Zone Lignée Gallardo V10',
    sketchfabId: 'd87095db289f405bb43aa086bb4321d0',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2011-lamborghini-gallardo-lp570-4-superleggera-d87095db289f405bb43aa086bb4321d0',
    modelFile: '/assets/glb/2011-lamborghini-gallardo-lp570-4-superleggera.glb',
    color: '#84cc16',
    accentColor: '#111827',
    caliperColor: '#eab308',
    bodyStyle: 'huracan',
    hasWing: true,
    standZone: 3,
    hp: 570,
    massKg: 1430,
    topSpeedKmh: 325,
    awd: true,
    gears: 6,
    redlineRpm: 8200,
    cd: 0.33
  },
  {
    id: '2011-lamborghini-gallardo-lp560-gt3',
    modele: 'Lamborghini Gallardo LP560-4 GT3',
    shortName: 'Gallardo LP560 GT3',
    annee: 2011,
    puissance: '570 ch (419 kW)',
    exemplairesProduits: 'Série compétition FIA GT3 (Reiter Engineering)',
    moteur: 'V10 atmosphérique 5,2 L (propulsion règlement GT3)',
    vitesseMax: '295 km/h (selon rapports circuit)',
    infosCles:
      'Préparée par Reiter Engineering pour le championnat FIA GT3 : convertie en propulsion, allégée à 1 190 kg à sec, avec arceau cage, fond plat et grand aileron carbone.',
    eraZone: 'Zone Lignée Gallardo V10',
    sketchfabId: '85d82c5f3da041378c8807a448d26022',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2011-lamborghini-gallardo-lp560-gt3-85d82c5f3da041378c8807a448d26022',
    modelFile: '/assets/glb/2011-lamborghini-gallardo-lp560-gt3.glb',
    color: '#e2e8f0',
    accentColor: '#16a34a',
    caliperColor: '#ef4444',
    bodyStyle: 'huracan',
    hasWing: true,
    standZone: 3,
    hp: 570,
    massKg: 1190,
    topSpeedKmh: 295,
    awd: false,
    gears: 6,
    redlineRpm: 8200,
    cd: 0.39
  },

  // ZONE 4 — Patrol & Concepts Futuristes (2010–2014)
  {
    id: '2010-lamborghini-sesto-elemento-scpd-police',
    modele: 'Lamborghini Sesto Elemento — SCPD Police',
    shortName: 'Sesto Elemento Police',
    annee: 2010,
    puissance: '570 ch (419 kW)',
    exemplairesProduits: '20 exemplaires (base) · Livrée SCPD Hot Pursuit',
    moteur: 'V10 atmosphérique 5,2 L',
    vitesseMax: '355 km/h',
    infosCles:
      'Unité d’interception SCPD inspirée de Need for Speed Hot Pursuit sur base Sesto Elemento tout carbone (999 kg) : rapport poids/puissance de 1,75 kg/ch et 0–100 km/h en 2,5 s.',
    eraZone: 'Zone Patrol & Concepts',
    sketchfabId: '9dfba5f127614688a0052250f0364f96',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2010-lamborghini-sesto-elemento-scpd-police-9dfba5f127614688a0052250f0364f96',
    modelFile: '/assets/glb/2010-lamborghini-sesto-elemento-scpd-police.glb',
    color: '#1e293b',
    accentColor: '#38bdf8',
    caliperColor: '#e52521',
    bodyStyle: 'stealth',
    hasWing: true,
    standZone: 4,
    hp: 570,
    massKg: 999,
    topSpeedKmh: 355,
    awd: true,
    gears: 6,
    redlineRpm: 8500,
    cd: 0.34
  },
  {
    id: '2011-lamborghini-aventador-lp-700-4-patrol',
    modele: 'Lamborghini Aventador LP700-4 — Patrol',
    shortName: 'Aventador Patrol',
    annee: 2011,
    puissance: '700 ch (515 kW)',
    exemplairesProduits: 'Spécification Patrouille Intercepteur (NFS Rivals)',
    moteur: 'V12 atmosphérique 6,5 L (boîte ISR 7 rapports)',
    vitesseMax: '350 km/h',
    infosCles:
      'Déclinaison d’intervention haute vitesse de l’Aventador LP700-4 dotée d’une rampe lumineuse profilée et d’une monocoque en fibre de carbone pour les poursuites à 350 km/h.',
    eraZone: 'Zone Patrol & Concepts',
    sketchfabId: 'ce300e7d0a224452be726fb71a26a84f',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2011-lamborghini-aventador-lp-700-4-patrol-ce300e7d0a224452be726fb71a26a84f',
    modelFile: '/assets/glb/2011-lamborghini-aventador-lp-700-4-patrol.glb',
    color: '#0f172a',
    accentColor: '#60a5fa',
    caliperColor: '#eab308',
    bodyStyle: 'modernV12',
    hasWing: false,
    standZone: 4,
    hp: 700,
    massKg: 1730,
    topSpeedKmh: 350,
    awd: true,
    gears: 7,
    redlineRpm: 8250,
    cd: 0.35
  },
  {
    id: '2013-lamborghini-egoista-concept',
    modele: 'Lamborghini Egoista Concept',
    shortName: 'Egoista Concept',
    annee: 2013,
    puissance: '600 ch (447 kW)',
    exemplairesProduits: '1 exemplaire unique (One-Off musée)',
    moteur: 'V10 atmosphérique 5,2 L',
    vitesseMax: '350 km/h (estimée)',
    infosCles:
      'Hommage du 50e anniversaire dessiné par Walter de Silva : cockpit monoplace inspiré de l’hélicoptère Apache avec verrière amovible orange et volets aérodynamiques actifs.',
    eraZone: 'Zone Patrol & Concepts',
    sketchfabId: 'cce6eb2322a74a079b8fdd596e6b932f',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2013-lamborghini-egoista-concept-cce6eb2322a74a079b8fdd596e6b932f',
    modelFile: '/assets/glb/2013-lamborghini-egoista-concept.glb',
    color: '#b8c0cc',
    accentColor: '#ff5a00',
    caliperColor: '#ff5a00',
    bodyStyle: 'stealth',
    hasWing: false,
    standZone: 4,
    hp: 600,
    massKg: 1050,
    topSpeedKmh: 350,
    awd: true,
    gears: 6,
    redlineRpm: 8500,
    cd: 0.33
  },
  {
    id: '2014-lamborghini-asterion-lpi910-4-concept',
    modele: 'Lamborghini Asterion LPI 910-4 Concept',
    shortName: 'Asterion LPI 910-4',
    annee: 2014,
    puissance: '910 ch cumulés (669 kW)',
    exemplairesProduits: '1 prototype unique (démonstrateur)',
    moteur: 'V10 5,2 L (610 ch) + 3 moteurs électriques (300 ch PHEV)',
    vitesseMax: '320 km/h',
    infosCles:
      'Premier démonstrateur hybride rechargeable de Sant’Agata présenté au Mondial de Paris 2014 : 910 ch cumulés, 0–100 km/h en 3,0 s et 50 km en mode zéro émission.',
    eraZone: 'Zone Patrol & Concepts',
    sketchfabId: '086f26c1445d4666b97d1aaea4044f53',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2014-lamborghini-asterion-lpi910-4-concept-086f26c1445d4666b97d1aaea4044f53',
    modelFile: '/assets/glb/2014-lamborghini-asterion-lpi910-4-concept.glb',
    color: '#1e3a8a',
    accentColor: '#94a3b8',
    caliperColor: '#38bdf8',
    bodyStyle: 'modernV12',
    hasWing: false,
    standZone: 4,
    hp: 910,
    massKg: 1850,
    topSpeedKmh: 320,
    awd: true,
    gears: 7,
    redlineRpm: 8500,
    cd: 0.31
  },

  // ZONE 5 — Séries Few-Off & One-Off (2012–2019)
  {
    id: '2012-lamborghini-sesto-elemento',
    modele: 'Lamborghini Sesto Elemento',
    shortName: 'Sesto Elemento',
    annee: 2012,
    puissance: '570 ch (419 kW)',
    exemplairesProduits: '20 exemplaires (usage circuit)',
    moteur: 'V10 atmosphérique 5,2 L',
    vitesseMax: '355 km/h',
    infosCles:
      'Baptisée « Sixième Élément » en référence au carbone, cette série ultra-limitée pèse seulement 999 kg grâce à sa monocoque et ses suspensions en carbone forgé : 0–100 km/h en 2,5 s.',
    eraZone: 'Zone Séries Few-Off',
    sketchfabId: '3afda9b41a6747ad848b783306df9d20',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2012-lamborghini-sesto-elemento-3afda9b41a6747ad848b783306df9d20',
    modelFile: '/assets/glb/2012-lamborghini-sesto-elemento.glb',
    color: '#27272a',
    accentColor: '#e11d48',
    caliperColor: '#e11d48',
    bodyStyle: 'stealth',
    hasWing: true,
    standZone: 5,
    hp: 570,
    massKg: 999,
    topSpeedKmh: 355,
    awd: true,
    gears: 6,
    redlineRpm: 8500,
    cd: 0.33
  },
  {
    id: '2013-lamborghini-veneno',
    modele: 'Lamborghini Veneno',
    shortName: 'Veneno',
    annee: 2013,
    puissance: '750 ch (552 kW)',
    exemplairesProduits: '4 coupés (3 clients + 1 prototype) + 9 roadsters',
    moteur: 'V12 atmosphérique 6,5 L',
    vitesseMax: '355 km/h',
    infosCles:
      'Dévoilée pour les 50 ans de Lamborghini à Genève, la Veneno transforme l’Aventador en prototype d’endurance homologué route avec carrosserie carbone à appui extrême.',
    eraZone: 'Zone Séries Few-Off',
    sketchfabId: 'd0cb32a70c3d4aa6b6036122f4924667',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2013-lamborghini-veneno-d0cb32a70c3d4aa6b6036122f4924667',
    modelFile: '/assets/glb/2013-lamborghini-veneno.glb',
    color: '#94a3b8',
    accentColor: '#dc2626',
    caliperColor: '#ef4444',
    bodyStyle: 'modernV12',
    hasWing: true,
    standZone: 5,
    hp: 750,
    massKg: 1490,
    topSpeedKmh: 355,
    awd: true,
    gears: 7,
    redlineRpm: 8400,
    cd: 0.36
  },
  {
    id: '2017-lamborghini-centenario-lp770-4',
    modele: 'Lamborghini Centenario LP770-4',
    shortName: 'Centenario LP770-4',
    annee: 2017,
    puissance: '770 ch (566 kW)',
    exemplairesProduits: '20 coupés (+ 20 roadsters)',
    moteur: 'V12 atmosphérique 6,5 L',
    vitesseMax: '350 km/h',
    infosCles:
      'Créée pour le centenaire de Ferruccio Lamborghini. Elle inaugure les roues arrière directrices et un spectaculaire diffuseur arrière à 6 lames en carbone apparent.',
    eraZone: 'Zone Séries Few-Off',
    sketchfabId: '82529deb133841c787e9eaa7e2f7374d',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2017-lamborghini-centenario-lp770-4-82529deb133841c787e9eaa7e2f7374d',
    modelFile: '/assets/glb/2017-lamborghini-centenario-lp770-4.glb',
    color: '#252932',
    accentColor: '#f5c400',
    caliperColor: '#f5c400',
    bodyStyle: 'modernV12',
    hasWing: true,
    standZone: 5,
    hp: 770,
    massKg: 1580,
    topSpeedKmh: 350,
    awd: true,
    gears: 7,
    redlineRpm: 8500,
    cd: 0.33
  },
  {
    id: '2017-lamborghini-centenario-roadster',
    modele: 'Lamborghini Centenario Roadster',
    shortName: 'Centenario Roadster',
    annee: 2017,
    puissance: '770 ch (566 kW)',
    exemplairesProduits: '20 exemplaires',
    moteur: 'V12 atmosphérique 6,5 L',
    vitesseMax: '350 km/h',
    infosCles:
      'Version découvrable dévoilée à Pebble Beach : coque monocoque tout carbone, aileron arrière extensible jusqu’à 150 mm et sonorité V12 pure à ciel ouvert.',
    eraZone: 'Zone Séries Few-Off',
    sketchfabId: 'd00e1300f0e54454b35c868c76ede002',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2017-lamborghini-centenario-roadster-d00e1300f0e54454b35c868c76ede002',
    modelFile: '/assets/glb/2017-lamborghini-centenario-roadster.glb',
    color: '#64748b',
    accentColor: '#eab308',
    caliperColor: '#eab308',
    bodyStyle: 'modernV12',
    hasWing: true,
    standZone: 5,
    hp: 770,
    massKg: 1620,
    topSpeedKmh: 350,
    awd: true,
    gears: 7,
    redlineRpm: 8500,
    cd: 0.35
  },
  {
    id: '2019-lamborghini-sc18-alston',
    modele: 'Lamborghini SC18 Alston',
    shortName: 'SC18 Alston',
    annee: 2019,
    puissance: '770 ch (566 kW)',
    exemplairesProduits: '1 exemplaire unique (Squadra Corse)',
    moteur: 'V12 atmosphérique 6,5 L',
    vitesseMax: '350 km/h',
    infosCles:
      'Premier modèle unique homologué route conçu par le département course Squadra Corse pour un client, intégrant prises d’air d’Huracán GT3 Evo et aileron carbone réglable.',
    eraZone: 'Zone Séries Few-Off',
    sketchfabId: 'f64ddc9ca05a4730ab7b84a0420c1a2c',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2019-lamborghini-sc18-alston-f64ddc9ca05a4730ab7b84a0420c1a2c',
    modelFile: '/assets/glb/2019-lamborghini-sc18-alston.glb',
    color: '#3f3f46',
    accentColor: '#ef4444',
    caliperColor: '#ef4444',
    bodyStyle: 'modernV12',
    hasWing: true,
    standZone: 5,
    hp: 770,
    massKg: 1550,
    topSpeedKmh: 350,
    awd: true,
    gears: 7,
    redlineRpm: 8500,
    cd: 0.36
  },

  // ZONE 6 — Huracán & Hommage Final V12 (2019–2024)
  {
    id: '2019-lamborghini-huracan-evo',
    modele: 'Lamborghini Huracán EVO',
    shortName: 'Huracán EVO',
    annee: 2019,
    puissance: '640 ch (470 kW)',
    exemplairesProduits: 'Production de série (gamme Huracán 2019–2024)',
    moteur: 'V10 atmosphérique 5,2 L',
    vitesseMax: '325 km/h',
    infosCles:
      'Évolution majeure recevant le V10 de la Performante, les roues arrière directrices et le calculateur prédictif LDVI (Lamborghini Dinamica Veicolo Integrata) : 0–100 km/h en 2,9 s.',
    eraZone: 'Zone Huracán & Invencible',
    sketchfabId: '1e01bcc6aac94b6194979a542f7acd05',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2019-lamborghini-huracan-evo-1e01bcc6aac94b6194979a542f7acd05',
    modelFile: '/assets/glb/2019-lamborghini-huracan-evo.glb',
    color: '#ea580c',
    accentColor: '#111827',
    caliperColor: '#f97316',
    bodyStyle: 'huracan',
    hasWing: false,
    standZone: 6,
    hp: 640,
    massKg: 1540,
    topSpeedKmh: 325,
    awd: true,
    gears: 7,
    redlineRpm: 8500,
    cd: 0.32
  },
  {
    id: '2023-lamborghini-invencible',
    modele: 'Lamborghini Invencible',
    shortName: 'Invencible',
    annee: 2023,
    puissance: '780 ch (574 kW)',
    exemplairesProduits: '1 exemplaire unique (One-Off)',
    moteur: 'V12 atmosphérique 6,5 L (ultime V12 non-hybride)',
    vitesseMax: '355 km/h',
    infosCles:
      'Ultime hommage au V12 purement atmosphérique sans hybridation avant la Revuelto. Carrosserie rouge Rosso Efesto tout carbone inspirée des Sesto Elemento, Veneno et Essenza SCV12.',
    eraZone: 'Zone Huracán & Invencible',
    sketchfabId: 'fec27b57fb4c4d3d9615645907b8452c',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2023-lamborghini-invencible-fec27b57fb4c4d3d9615645907b8452c',
    modelFile: '/assets/glb/2023-lamborghini-invencible.glb',
    color: '#dc2626',
    accentColor: '#111827',
    caliperColor: '#ef4444',
    bodyStyle: 'modernV12',
    hasWing: true,
    standZone: 6,
    hp: 780,
    massKg: 1560,
    topSpeedKmh: 355,
    awd: true,
    gears: 7,
    redlineRpm: 8500,
    cd: 0.34
  },
  {
    id: '2024-lamborghini-huracan-sterrato',
    modele: 'Lamborghini Huracán Sterrato',
    shortName: 'Huracán Sterrato',
    annee: 2024,
    puissance: '610 ch (449 kW)',
    exemplairesProduits: '1 499 exemplaires',
    moteur: 'V10 atmosphérique 5,2 L',
    vitesseMax: '260 km/h (limitée pneus tout-terrain)',
    infosCles:
      'Première supercar tout-terrain de série à moteur V10 : garde au sol rehaussée de 44 mm, écope de toit anti-poussière, protections sous châssis et mode Rallye.',
    eraZone: 'Zone Huracán & Invencible',
    sketchfabId: '7af3c1063acf4439a7e69e05eaf94b9b',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2024-lamborghini-huracan-sterrato-7af3c1063acf4439a7e69e05eaf94b9b',
    modelFile: '/assets/glb/2024-lamborghini-huracan-sterrato.glb',
    color: '#65a30d',
    accentColor: '#1f2937',
    caliperColor: '#eab308',
    bodyStyle: 'huracan',
    hasWing: false,
    standZone: 6,
    hp: 610,
    massKg: 1590,
    topSpeedKmh: 260,
    awd: true,
    gears: 7,
    redlineRpm: 8500,
    cd: 0.37
  },

  // ZONE 7 — Préparations Vorsteiner & Liberty Walk (2013–2024)
  {
    id: '2013-vorsteiner-lamborghini-aventador-v',
    modele: 'Vorsteiner Lamborghini Aventador-V (LP740)',
    shortName: 'Vorsteiner Aventador-V',
    annee: 2013,
    puissance: '740 ch (544 kW)',
    exemplairesProduits: 'Préparation limitée Vorsteiner Nero',
    moteur: 'V12 atmosphérique 6,5 L + cartographie & échappement',
    vitesseMax: '352 km/h',
    infosCles:
      'Préparation aérodynamique en carbone autoclave signée Vorsteiner (splitter avant, ouïes élargies, grand aileron arrière et jantes forgées) portée à 740 ch.',
    eraZone: 'Zone Préparations Tuner',
    sketchfabId: '762149a5e6ac4bdeb50a90cc2275ba55',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2013-vorsteiner-lamborghini-aventador-v-762149a5e6ac4bdeb50a90cc2275ba55',
    modelFile: '/assets/glb/2013-vorsteiner-lamborghini-aventador-v.glb',
    color: '#e5e7eb',
    accentColor: '#111827',
    caliperColor: '#f59e0b',
    bodyStyle: 'modernV12',
    hasWing: true,
    standZone: 7,
    hp: 740,
    massKg: 1695,
    topSpeedKmh: 352,
    awd: true,
    gears: 7,
    redlineRpm: 8350,
    cd: 0.34
  },
  {
    id: '2021-vorsteiner-lamborghini-huracan-evo-2wd',
    modele: 'Vorsteiner Lamborghini Huracán EVO 2WD',
    shortName: 'Vorsteiner Huracán 2WD',
    annee: 2021,
    puissance: '610 ch (449 kW)',
    exemplairesProduits: 'Programme aéro carbone Vorsteiner VRS',
    moteur: 'V10 atmosphérique 5,2 L (propulsion RWD)',
    vitesseMax: '325 km/h',
    infosCles:
      'Basée sur l’Huracán EVO propulsion (610 ch) et équipée du programme carbone Vorsteiner : capot ventilé, lames latérales VRS et aileron col de cygne Monza Edizione.',
    eraZone: 'Zone Préparations Tuner',
    sketchfabId: 'bc7a0fd6a5fb480a9e2420228dd19793',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2021-vorsteiner-lamborghini-huracan-evo-2wd-bc7a0fd6a5fb480a9e2420228dd19793',
    modelFile: '/assets/glb/2021-vorsteiner-lamborghini-huracan-evo-2wd.glb',
    color: '#3b82f6',
    accentColor: '#0f172a',
    caliperColor: '#eab308',
    bodyStyle: 'huracan',
    hasWing: true,
    standZone: 7,
    hp: 610,
    massKg: 1480,
    topSpeedKmh: 325,
    awd: false,
    gears: 7,
    redlineRpm: 8500,
    cd: 0.34
  },
  {
    id: '2024-lbsilhouette-works-murcielago-gt-evo',
    modele: 'LB-Silhouette Works Murciélago GT EVO',
    shortName: 'LBWK Murciélago GT EVO',
    annee: 2024,
    puissance: '640 ch (471 kW)',
    exemplairesProduits: 'Kit widebody limité Liberty Walk',
    moteur: 'V12 atmosphérique 6,5 L',
    vitesseMax: '335 km/h',
    infosCles:
      'Transformation widebody radicale signée Liberty Walk : ailes élargies façon GT1, prise d’air de toit inspirée de la Veneno, diffuseur massif et capot moteur ajouré.',
    eraZone: 'Zone Préparations Tuner',
    sketchfabId: '64f859d01c9345429874513cf561ec12',
    sketchfabUrl:
      'https://sketchfab.com/3d-models/2024-lbsilhouette-works-murcielago-gt-evo-64f859d01c9345429874513cf561ec12',
    modelFile: '/assets/glb/2024-lbsilhouette-works-murcielago-gt-evo.glb',
    color: '#f43f5e',
    accentColor: '#18181b',
    caliperColor: '#f43f5e',
    bodyStyle: 'murcielago',
    hasWing: true,
    standZone: 7,
    hp: 640,
    massKg: 1640,
    topSpeedKmh: 335,
    awd: true,
    gears: 6,
    redlineRpm: 8200,
    cd: 0.38
  }
];
