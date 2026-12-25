# @rouftomb/webcam

## 0.2.2

### Patch Changes

- 7218a7b: Déclarer `@rouftomb/core` avec une plage de versions publiable (`^0.3.0`) au
  lieu du protocole `workspace:^`, que npm ne réécrit pas à la publication : le
  paquet publié réclamait une dépendance inexistante sur le registre et
  l'installation échouait avec `EUNSUPPORTEDPROTOCOL`. Le lien vers le paquet du
  monorepo reste actif en développement, la version publiée satisfaisant la
  plage.

## 0.2.1

### Patch Changes

- Updated dependencies [b5319c9]
  - @rouftomb/core@0.3.0

## 0.2.0

### Minor Changes

- `Webcam` accepte une prop `messages`, fusionnée avec le dictionnaire de la
  locale.

### Patch Changes

- Updated dependencies
  - @rouftomb/core@0.2.1

## 0.1.0

### Minor Changes

- 6755e9b: Première version de la webcam Tailwind : `useWebcam` (permission, flux, bascule
  de caméra, erreurs normalisées, capture photo), `useMediaRecorder` (webm/mp4,
  chronomètre), `useMediaGallery` (URL d'objet révoquées), téléchargement et
  partage Web Share, preset `Webcam` (miroir, vumètre, galerie, libellés
  accessibles) et messages en 8 langues.

### Patch Changes

- Updated dependencies [22657e8]
- Updated dependencies [308732d]
- Updated dependencies [fa2d4e0]
- Updated dependencies [4952d61]
- Updated dependencies [6755e9b]
- Updated dependencies [deced98]
  - @rouftomb/core@0.2.0
