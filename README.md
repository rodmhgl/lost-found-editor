# Lost+Found Editor

A free, open-source editor and controller for the Lost + Found stereo multi-effects pedal. It runs in the browser (Chrome/Edge, via Web MIDI).

> **Not affiliated with Chase Bliss.** "Lost + Found" is used only to describe compatibility. This project uses none of their names, logos or artwork.

## Try it

The latest build from `main` is published at <https://rodmhgl.github.io/lost-found-editor/>. It works without a MIDI device: the built-in Virtual Pedal stands in for the hardware. Chrome and Edge offer to install it as an app (Settings → App → Install), which gives it its own window and lets it open offline.

## Status

Early development: the tracer bullet (Mix knob → Virtual Pedal) is in place. See [SPEC.md](SPEC.md), the domain glossary in [CONTEXT.md](CONTEXT.md) and the open [hardware checks](docs/hardware-checks.md).

## Development

Requires Node 20+.

```sh
npm install
npm run dev         # start the app on http://localhost:5173
npm run typecheck
npm test            # Vitest unit tests
npx playwright install chromium   # once
npm run e2e         # Playwright tests against the Virtual Pedal
npm run render-icons  # after editing public/icon*.svg
```

The service worker exists only in the build (`npm run build && npm run preview`), never under `npm run dev`.

## Deployment

CI (`.github/workflows/ci.yml`) publishes the browser build to GitHub Pages on every push to `main`, once the tests pass. The repository's Pages source must be set to "GitHub Actions".

## Reference manuals

The pedal manual and MIDI manual are published by Chase Bliss on their [manuals page](https://www.chasebliss.com/manuals). They are not redistributed here. For local development, put the PDFs in the repo root as `Lost+Found_v1_Manual.pdf` and `Lost+Found_v1_MIDI_Manual.pdf` (the v1 pedal manuals, which predate firmware 2.0), where `.gitignore` excludes them.

## License

MIT
