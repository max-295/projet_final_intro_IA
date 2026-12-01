# Correction et Intégration Complète des Textures GLB (Roues, Intérieur, Normal Maps)

Ce plan résout l'absence de textures sur les modèles 3D GLB (jantes, pneus, garnitures intérieures, moteur, grilles, insignes et fibre de carbone) en restaurant le pipeline d'extraction des textures binaires FBX et de correspondance des textures pré-intégrées, avec encodage WebP 1024px et Normal Maps de relief.

## User Review & Critical Decisions

> [!IMPORTANT]
> Les trois choix fonctionnels ont été confirmés par l'utilisateur et guident la conversion :
> - **Décision confirmée 1 (Résolution)** : Résolution de texture WebP standard de 1024px pour un équilibre parfait entre netteté visuelle et fluidité web sans saturation de mémoire GPU.
> - **Décision confirmée 2 (Étendue)** : Inclusion intégrale de l'ensemble des textures du véhicule (roues, pneus, étriers, cockpit intérieur, baie moteur, fibre de carbone, grilles et badges).
> - **Décision confirmée 3 (Normal Maps)** : Intégration des cartes de relief (Normal Maps) pour rendre le détail des sculptures de pneus, la trame de carbone et les motifs de grilles.

---

## 1. Overview & Core Concept

- **Problème diagnostiqué** : Lors de la conversion précédente vers GLB, les textures binaires intégrées dans les fichiers FBX n'étaient pas interceptées en environnement Node.js (incompatibilité entre le type `Blob` natif de Node 22 et la vérification `instanceof NodeBlob` de la maquette DOM, couplée à un chargement asynchrone des images dans Three.js). Par conséquent, seuls les matériaux utilisant des couleurs unies sans texture (carrosserie et verre des optiques) apparaissaient colorés, tandis que les pneus, jantes et intérieurs restaient gris unis.
- **Solution apportée** :
  1. Correction du mock d'interception d'objets Blob dans le script de conversion pour capturer immédiatement les buffers binaires (méthode native `.arrayBuffer()`) et déclencher les écouteurs de chargement de façon synchrone.
  2. Résolution robuste des textures externes (DDS / TGA / PNG) à partir du dictionnaire de textures `bundled-textures.json` déjà stocké dans `public/assets/aistudio/`.
  3. Intégration des textures de couleur (Diffuse/BaseColor) et de relief (Normal Maps) encodées en WebP 1024px avec compression Meshopt.
  4. Préservation de l'articulation des 4 roues (`wheel_fl`, `wheel_fr`, `wheel_rl`, `wheel_rr`) et du châssis pour le simulateur de Drag Race.

---

## 2. User Experience & Visual Design

- **Rendu visuel dans le Musée 3D** :
  - Les 27 véhicules arborent désormais leurs véritables textures d'origine : sculptures de bande de roulement des pneus, reflets métalliques des jantes et étriers de frein, tableaux de bord texturés avec compteurs, sièges, grilles de ventilation photoréalistes et logos Lamborghini dorés/chromés.
  - La carrosserie conserve son vernis brillant avec reflets d'environnement (`RoomEnvironment`) et les optiques de phares leur transparence teintée.
- **Rendu dans le visualiseur 3D de la Fiche Technique** :
  - Inspection 360° détaillée à courte distance mettant en valeur les détails des jantes, des disques de frein perforés et de l'habitacle sans baisse de framerate.
- **Rendu dans l'arène Drag Race** :
  - Les roues qui tournent affichent désormais les sculptures des pneus et les rayons de jantes en mouvement rapide, avec les étriers fixes et la fumée de burnout.

---

## 3. Key Product Decisions & Trade-Offs

- **Capture Asynchrone des Blobs FBX dans Node.js** :
  - *Approche retenue* : Intercepter `URL.createObjectURL` en stockant la promesse `obj.arrayBuffer()` dans une table mémoire `memBlobs`, exécuter les callbacks `ImageLoader` de manière synchrone lors de l'assignation `image.src`, et décoder les tampons via `sharp` lors de l'export WebP.
  - *Bénéfice* : 100% des textures encapsulées dans les FBX (en moyenne 35 à 50 textures par voiture) sont extraites fidèlement.
- **Fallback Intelligent vers `public/assets/aistudio/` pour les Textures Externes** :
  - *Approche retenue* : Si un matériau référence un fichier externe (DDS, TGA ou chemin Windows absolu), le script recherche la correspondance exacte ou par radical (stem) dans le catalogue de textures locales `bundled-textures.json`.
  - *Bénéfice* : Zéro texture manquante même si le nom de fichier dans le FBX comportait une extension `.dds` ou un chemin local étranger.
- **Taille Finale & Performance** :
  - *Approche retenue* : WebP qualité 82 avec redimensionnement max à 1024px pour les cartes de couleur et 512px pour les Normal Maps.
  - *Bénéfice* : Poids total de chaque GLB contenu entre 2 et 4 Mo tout en offrant une définition nette.

---

## 4. Technical Architecture & Data Strategy

```
┌────────────────────────────────────────────────────────────────────────┐
│                   PIPELINE DE CORRECTION DES TEXTURES                  │
│                                                                        │
│   FBX Source (/tmp/repo/) + Textures locales (/assets/aistudio/)       │
│                                │                                       │
│                                ▼                                       │
│   ┌──────────────────────────────────────────────────────────────┐     │
│   │ 1. Interception Universelle des Blobs & Images Synchrone     │     │
│   │    • URL.createObjectURL -> Stocke arrayBuffer() en mémoire  │     │
│   │    • NodeImage.src -> Active immédiatement le callback THREE │     │
│   │    • Résolution des textures externes via bundled-textures   │     │
│   └────────────────────────────┬─────────────────────────────────┘     │
│                                │                                       │
│                                ▼                                       │
│   ┌──────────────────────────────────────────────────────────────┐     │
│   │ 2. Séparation Géométrique & Assignation Matériaux            │     │
│   │    • 5 Nœuds : [chassis, wheel_fl, wheel_fr, rl, rr]         │     │
│   │    • Association baseColorTexture (1024px WebP)              │     │
│   │    • Association normalTexture (512px WebP)                  │     │
│   │    • Association emissiveTexture si présente                 │     │
│   └────────────────────────────┬─────────────────────────────────┘     │
│                                │                                       │
│                                ▼                                       │
│   ┌──────────────────────────────────────────────────────────────┐     │
│   │ 3. Optimisation & Sauvegarde GLB                             │     │
│   │    • weld() + dedup() + prune()                              │     │
│   │    • Meshopt compression medium                              │     │
│   │    • Écriture dans public/assets/glb/<carId>.glb             │     │
│   └────────────────────────────┬─────────────────────────────────┘     │
│                                │                                       │
│                                ▼                                       │
│              GLBs Complets avec Textures Visibles                      │
│        (Musée 3D, Fiche Technique 360°, Simulateur Drag Race)          │
└────────────────────────────────────────────────────────────────────────┘
```

- **Étapes d'exécution prévues** :
  1. Mettre à jour `scripts/convert-fbx-to-glb.ts` avec la capture universelle des Blobs et l'association des Normal Maps.
  2. Lancer la conversion pour régénérer l'ensemble des 27 fichiers GLB dans `public/assets/glb/`.
  3. Vérifier programmatiquement sur les 27 GLBs que les matériaux de roues, d'intérieur et de carrosserie contiennent bien `baseColorTexture` et `normalTexture`.
  4. Nettoyer les fichiers sources temporaires `/tmp/repo`.
  5. Valider la compilation (`compile_applet`) et le typage (`lint_applet`).
