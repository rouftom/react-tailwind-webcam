# @rouftomb/webcam

React camera for Tailwind: permission, stream, camera switch, photo capture,
`MediaRecorder` recording, gallery and level meter. **Eight languages**, no
dependency apart from React and [`@rouftomb/core`](../core).

```bash
bun add @rouftomb/webcam
```

## Getting started

```tsx
import { Webcam } from '@rouftomb/webcam'

;<Webcam locale="fr" audio onCapture={async media => upload(media.blob)} />
```

Nothing starts on load: the permission is requested on click on "Start camera".
On mobile, `videoConstraints={{ facingMode: 'environment' }}` opens the rear
camera.

## `useWebcam`

The hook handles the camera lifecycle; `Webcam` is only its shell.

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

| Option             | Default                  | Role                                                |
| ------------------ | ------------------------ | --------------------------------------------------- |
| `videoConstraints` | `{ facingMode: 'user' }` | constraints passed to `getUserMedia`                |
| `audio`            | `false`                  | request the microphone (level meter, sound while recording) |
| `autoStart`        | `false`                  | start on mount                                      |
| `deviceId`         | -                        | initial camera                                      |
| `listDevices`      | `true`                   | enumerate the cameras after permission              |
| `onError`          | -                        | receive each normalised `WebcamError`               |

`status` is `idle`, `requesting`, `live` or `error`. `stop()` stops the tracks -
the camera light goes off - and returns to `idle`; on unmount, the tracks are
stopped. `switchCamera()` switches to the next camera of `devices`.

### Errors

`error.code` is stable, `error.name` and `error.message` come from the browser:

| Code                | Typical cause                          |
| ------------------- | --------------------------------------- |
| `permission-denied` | `NotAllowedError`, `SecurityError`      |
| `not-found`         | `NotFoundError`, `DevicesNotFoundError` |
| `in-use`            | `NotReadableError`, `TrackStartError`   |
| `overconstrained`   | `OverconstrainedError`                  |
| `not-supported`     | `getUserMedia` missing, `TypeError`     |
| `unknown`           | everything else                         |

`describeWebcamError(error, t)` gives the translated label.

### Photo

```ts
const media = await capture({ type: 'image/jpeg', quality: 0.9 })

if (media) {
  console.log(media.blob.size, media.width, media.height, media.url)
}
```

`capture` returns `null` as long as the video has no dimensions (metadata not
loaded) or if the canvas is unavailable: it is harmless, the user can click
again. `capturePhoto(video, options)` does the same outside the hook.

## Recording

`useMediaRecorder(stream, options)` records the stream and produces a `Blob`:

```tsx
const recorder = useMediaRecorder(stream, {
  mimeType: 'video/webm;codecs=vp9'
})

recorder.start()
// … later
const blob = await recorder.stop()
```

| Field                | Role                                               |
| -------------------- | -------------------------------------------------- |
| `isSupported`        | `MediaRecorder` present                            |
| `isRecording`        | recording in progress                              |
| `elapsed`            | elapsed milliseconds (timer every quarter second)  |
| `mimeType`           | type actually retained by the browser              |
| `start()` / `stop()` | start / return the file (`null` when empty)        |
| `error`              | normalised cause                                   |

Types tried in order:

| Browser               | Type                                                   |
| --------------------- | ------------------------------------------------------ |
| Chrome, Edge, Firefox | `video/webm;codecs=vp9`, then `vp8`, then `video/webm` |
| Safari                | `video/mp4;codecs=avc1`, then `video/mp4`              |

An explicit `mimeType` wins if it is advertised; otherwise `pickMimeType()`
falls back to the list. `supportsMimeType(type)` and `isRecordingSupported()`
let you hide the action before displaying it.

## Gallery, download, share

`useMediaGallery()` keeps the `MediaCapture` entries and **revokes the object
URLs** on removal, on clear and on unmount:

```ts
const gallery = useMediaGallery()

gallery.add(media)
gallery.remove(media.id) // revokes media.url
gallery.clear()
```

A `MediaCapture` carries `id`, `kind` (`photo`/`video`), `blob`, `url`,
`mimeType`, `createdAt`, and depending on the case `width`/`height` or
`duration`.

- `downloadMedia(media, filename?)` triggers the download and returns the name
  used (`webcam-2026-12-16-143207.jpg`);
- `shareMedia(media)` goes through the Web Share API if it accepts files and
  returns `false` otherwise - the caller can then download;
- `canShareMedia()` tests file sharing;
- `formatBytes` and `formatDuration` dress the gallery.

## `Webcam` component

| Prop                                              | Default               | Role                              |
| ------------------------------------------------- | --------------------- | --------------------------------- |
| `title`                                           | -                     | title above the frame             |
| `mirrored` / `showMirrorToggle`                   | `true` / `true`       | initial mirror and button         |
| `aspectRatio`                                     | `'4 / 3'`             | frame ratio                       |
| `captureFormat` / `captureQuality`                | `image/jpeg` / `0.92` | photo                             |
| `videoMimeType`                                   | auto list             | recording type                    |
| `showControls` / `showGallery`                    | `true`                | controls, gallery                 |
| `showAudioLevel`                                  | `true`                | level meter when `audio` is true  |
| `onCapture`                                       | -                     | each photo/video produced         |
| `onGalleryChange`                                 | -                     | gallery changed (not on mount)    |
| `className` / `frameClassName` / `videoClassName` | -                     | classes per part                  |

It also accepts every `useWebcam` option (`audio`, `autoStart`, `deviceId`,
`videoConstraints`, `listDevices`, `onError`), `locale` and `messages`.

## Translations

Eight locales: `fr`, `en`, `de`, `es`, `ar`, `ja`, `ko`, `zh`. The default locale
is English, like the rest of the line.

The `messages` prop merges partial overrides with the dictionary of the locale:

```tsx
<Webcam messages={{ capture: 'Take a shot' }} />
```

The labels live in `@rouftomb/core` (`WEBCAM_MESSAGES`, `getWebcamMessages`) and
are composed by `useWebcamTranslator`: application translator
(`TranslatorContext`) → webcam dictionary → raw key. Outside a component:

```ts
const t = createWebcamTranslator('fr', { capture: 'Photographier' })
t('capture') // « Photographier »
```

## Styling

Utility classes and `--rt-*` tokens as arbitrary values, with a hard-coded
fallback (`var(--rt-color-primary, #2563eb)`): the components stay readable
without a theme. No precompiled CSS is shipped.

```css
@import 'tailwindcss';
@source '../node_modules/@rouftomb/webcam/dist';
```

The tokens are injected with `tokensToCssText(createTokens({…}))` (see
`@rouftomb/core`).

## Accessibility

- the camera is a named region (`role="group"`), the status is a `role="status"`
  region (`aria-live="polite"`);
- errors go through `role="alert"`, with a "Retry" button;
- the level meter is a named `role="meter"`, bounded `0`-`100`;
- each gallery action has an accessible name ("Download Photo", "Remove Video");
- the component is audited with axe in the tests (`color-contrast` excepted,
  happy-dom paints nothing).

## Browsers and limitations

- **HTTPS or `localhost`** is mandatory: `getUserMedia` is refused elsewhere.
- The permission must come from a user gesture on iOS Safari; `autoStart` fails
  silently in that case, hence the default to `false`.
- Camera labels (`device.label`) are only filled in after authorisation; the
  list is therefore re-enumerated after `start()`.
- Safari records in mp4 (H.264); Chrome, Edge and Firefox in webm. No transcoding
  is done on the package side.
- The level meter requires `audio` and an `AudioContext` (absent in SSR,
  ignored).
- Some machines only allow one application at a time on the camera: `in-use`
  covers that case.
- No filters, printing, full-screen dialog or automatic upload: `onCapture`
  receives the `Blob`, and uploading it is up to the integrator (for instance
  with `@rouftomb/uploader`).

## License

MIT (c) rouftom
