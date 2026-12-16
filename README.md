# @rouftomb/webcam

Caméra React pour Tailwind : permission, flux, bascule de caméra, capture photo,
enregistrement `MediaRecorder`, galerie et vumètre. **Huit langues**, aucune
dépendance hors React et [`@rouftomb/core`](../core).

```bash
bun add @rouftomb/webcam
```

## Démarrage

```tsx
import { Webcam } from '@rouftomb/webcam'

;<Webcam locale="fr" audio onCapture={async media => upload(media.blob)} />
```

Rien ne démarre au chargement : la permission est demandée au clic sur
« Démarrer la caméra ». Sur mobile, `videoConstraints={{ facingMode: 'environment' }}`
ouvre la caméra arrière.

## `useWebcam`

Le hook gère le cycle de vie de la caméra ; `Webcam` n'est que son habillage.

```tsx
const {
  videoRef,
  stream,
  status,
  error,
  devices,
  deviceId,
  isSupported,
  start,
  stop,
  switchCamera,
  capture
} = useWebcam({ audio: true })

return <video ref={videoRef} autoPlay playsInline muted />
```

| Option             | Défaut                   | Rôle                                                |
| ------------------ | ------------------------ | --------------------------------------------------- |
| `videoConstraints` | `{ facingMode: 'user' }` | contraintes passées à `getUserMedia`                |
| `audio`            | `false`                  | demander le micro (vumètre, son à l'enregistrement) |
| `autoStart`        | `false`                  | démarrer au montage                                 |
| `deviceId`         | —                        | caméra initiale                                     |
| `listDevices`      | `true`                   | énumérer les caméras après autorisation             |
| `onError`          | —                        | recevoir chaque `WebcamError` normalisée            |

`status` vaut `idle`, `requesting`, `live` ou `error`. `stop()` coupe les pistes
— le voyant de la caméra s'éteint — et repasse en `idle` ; au démontage, les
pistes sont arrêtées. `switchCamera()` passe à la caméra suivante de `devices`.

### Erreurs

`error.code` est stable, `error.name` et `error.message` viennent du navigateur :

| Code                | Cause typique                           |
| ------------------- | --------------------------------------- |
| `permission-denied` | `NotAllowedError`, `SecurityError`      |
| `not-found`         | `NotFoundError`, `DevicesNotFoundError` |
| `in-use`            | `NotReadableError`, `TrackStartError`   |
| `overconstrained`   | `OverconstrainedError`                  |
| `not-supported`     | `getUserMedia` absent, `TypeError`      |
| `unknown`           | tout le reste                           |

`describeWebcamError(error, t)` donne le libellé traduit.

### Photo

```ts
const media = await capture({ type: 'image/jpeg', quality: 0.9 })

if (media) {
  console.log(media.blob.size, media.width, media.height, media.url)
}
```

`capture` renvoie `null` tant que la vidéo n'a pas de dimensions (métadonnées non
chargées) ou si le canvas est indisponible : c'est sans danger, l'utilisateur
peut recliquer. `capturePhoto(video, options)` fait la même chose hors du hook.

## Enregistrement

`useMediaRecorder(stream, options)` enregistre le flux et produit un `Blob` :

```tsx
const recorder = useMediaRecorder(stream, {
  mimeType: 'video/webm;codecs=vp9'
})

recorder.start()
// … plus tard
const blob = await recorder.stop()
```

| Champ                | Rôle                                               |
| -------------------- | -------------------------------------------------- |
| `isSupported`        | `MediaRecorder` présent                            |
| `isRecording`        | enregistrement en cours                            |
| `elapsed`            | millisecondes écoulées (timer au quart de seconde) |
| `mimeType`           | type réellement retenu par le navigateur           |
| `start()` / `stop()` | démarrer / rendre le fichier (`null` si vide)      |
| `error`              | cause normalisée                                   |

Types essayés dans l'ordre :

| Navigateur            | Type                                                   |
| --------------------- | ------------------------------------------------------ |
| Chrome, Edge, Firefox | `video/webm;codecs=vp9`, puis `vp8`, puis `video/webm` |
| Safari                | `video/mp4;codecs=avc1`, puis `video/mp4`              |

Un `mimeType` explicite gagne s'il est annoncé ; sinon `pickMimeType()` retombe
sur la liste. `supportsMimeType(type)` et `isRecordingSupported()` permettent de
masquer l'action avant de l'afficher.

## Galerie, téléchargement, partage

`useMediaGallery()` garde les `MediaCapture` et **révoque les URL d'objet** au
retrait, au vidage et au démontage :

```ts
const gallery = useMediaGallery()

gallery.add(media)
gallery.remove(media.id) // révoque media.url
gallery.clear()
```

Un `MediaCapture` porte `id`, `kind` (`photo`/`video`), `blob`, `url`,
`mimeType`, `createdAt`, et selon le cas `width`/`height` ou `duration`.

- `downloadMedia(media, filename?)` déclenche le téléchargement et renvoie le nom
  utilisé (`webcam-2026-12-16-143207.jpg`) ;
- `shareMedia(media)` passe par l'API Web Share si elle accepte les fichiers et
  renvoie `false` sinon — l'appelant peut alors télécharger ;
- `canShareMedia()` teste le partage de fichiers ;
- `formatBytes` et `formatDuration` habillent la galerie.

## Composant `Webcam`

| Prop                                              | Défaut                | Rôle                              |
| ------------------------------------------------- | --------------------- | --------------------------------- |
| `title`                                           | —                     | titre au-dessus du cadre          |
| `mirrored` / `showMirrorToggle`                   | `true` / `true`       | miroir initial et bouton          |
| `aspectRatio`                                     | `'4 / 3'`             | ratio du cadre                    |
| `captureFormat` / `captureQuality`                | `image/jpeg` / `0.92` | photo                             |
| `videoMimeType`                                   | liste auto            | type d'enregistrement             |
| `showControls` / `showGallery`                    | `true`                | contrôles, galerie                |
| `showAudioLevel`                                  | `true`                | vumètre quand `audio` est vrai    |
| `onCapture`                                       | —                     | chaque photo/vidéo produite       |
| `onGalleryChange`                                 | —                     | galerie modifiée (pas au montage) |
| `className` / `frameClassName` / `videoClassName` | —                     | classes par partie                |

Il accepte aussi toutes les options de `useWebcam` (`audio`, `autoStart`,
`deviceId`, `videoConstraints`, `listDevices`, `onError`) et `locale`.

## Traductions

Huit locales : `fr`, `en`, `de`, `es`, `ar`, `ja`, `ko`, `zh`. La locale par
défaut est l'anglais, comme le reste de la gamme.

Les libellés vivent dans `@rouftomb/core` (`WEBCAM_MESSAGES`,
`getWebcamMessages`) et sont composés par `useWebcamTranslator` : traducteur de
l'application (`TranslatorContext`) → dictionnaire webcam → clé brute. Hors
composant :

```ts
const t = createWebcamTranslator('fr', { capture: 'Photographier' })
t('capture') // « Photographier »
```

## Styling

Classes utilitaires et tokens `--rt-*` en valeurs arbitraires, avec repli en dur
(`var(--rt-color-primary, #2563eb)`) : les composants restent lisibles sans
thème. Aucun CSS précompilé n'est livré.

```css
@import 'tailwindcss';
@source '../node_modules/@rouftomb/webcam/dist';
```

Les tokens s'injectent avec `tokensToCssText(createTokens({…}))` (voir
`@rouftomb/core`).

## Accessibilité

- la caméra est une région nommée (`role="group"`), l'état est une région
  `role="status"` (`aria-live="polite"`) ;
- les erreurs passent par `role="alert"`, avec un bouton « Réessayer » ;
- le vumètre est un `role="meter"` nommé, borné `0`–`100` ;
- chaque action de galerie a un nom accessible (« Télécharger Photo »,
  « Retirer Vidéo ») ;
- le composant est audité avec axe dans les tests (`color-contrast` excepté,
  happy-dom ne peignant rien).

## Navigateurs et limites

- **HTTPS ou `localhost`** est obligatoire : `getUserMedia` est refusé ailleurs.
- La permission doit venir d'un geste utilisateur sur iOS Safari ; `autoStart`
  échoue silencieusement dans ce cas, d'où le défaut à `false`.
- Les libellés de caméras (`device.label`) ne sont renseignés qu'après
  autorisation ; la liste est donc réénumérée après `start()`.
- Safari enregistre en mp4 (H.264) ; Chrome, Edge et Firefox en webm. Aucun
  transcodage n'est fait côté paquet.
- Le vumètre exige `audio` et un `AudioContext` (absent en SSR, ignoré).
- Certaines machines n'autorisent qu'une application à la fois sur la caméra :
  `in-use` couvre ce cas.
- Pas de filtres, d'impression, de dialogue plein écran ni d'envoi automatique :
  `onCapture` reçoit le `Blob`, à l'intégrateur de le téléverser (par exemple
  avec `@rouftomb/uploader`).
- Le paquet MUI de référence `packages/mui/webcam/reference` n'a jamais été
  publié ; la version Tailwind reprend capture, miroir, enregistrement et
  partage, sans dépendance MUI.
