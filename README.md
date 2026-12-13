# Hello, my name is

A single-page Angular 21.2.25 introduction inside a curved CRT. The sticker is rendered HTML, with a small generated displacement map, CSS scanlines, phosphor texture, vignette and glass reflection. The keyboard-accessible power button switches between the introduction and standby. Motion follows the visitor's reduced-motion preference.

The name cycles through ten fonts in order, starting with UnifrakturCook and looping back after the tenth. A fresh random delay of 2–4 seconds follows each switch. Font faces are preloaded and the name is resized after every change. Rotation pauses while the television is off, the browser tab is hidden, or reduced motion is enabled. No additional environment variables are needed.

## Local development

Use Node 22.22.0 or Node 24 and npm. Run `npm ci`, copy `.env.example` to `.env`, optionally set `PUBLIC_DISPLAY_NAME`, and run `npm start`. Open `http://localhost:4200`. Angular starts a local sticker API through its development proxy. The development wall lives in `.cache/visitor-wall/stickers.sqlite`.

## Visitor stickers

Choose **Leave your hello**, enter a public name or alias, select a color and lettering, then choose a spot. Tap, drag or use the arrow keys to position the sticker. **Stick it here** publishes it with a permanent random tilt. The wall uses relative coordinates and refreshes every 30 seconds in visible tabs.

The API assigns a random first-party browser cookie and stores its hash with the sticker. A unique database constraint limits each cookie to one sticker. Clearing cookies or switching browsers creates a new identity. Visitors sharing a network can each participate.

`PUBLIC_DISPLAY_NAME` is **public build-time text**, not a secret. Missing or blank values render `YOUR NAME`. Values are normalized to NFC, trimmed, and limited to 120 Unicode characters without control characters. Unicode names and punctuation are supported. Restart the development server or rebuild the production image after changes. The generated module uses JSON serialization and Angular text interpolation; markup is never interpreted as HTML. Other environment variables are not bundled.

## Deployment with VPS Admin

The single `web` service runs Node and serves the Angular build, `/api/stickers` and `/health` on port 80. Compose mounts the named `stickers` volume at `/app/data` for SQLite. Preserve this volume when redeploying. VPS Admin supplies subdomain routing and HTTPS.

1. Supply the optional public key **`PUBLIC_DISPLAY_NAME`** in the build environment used by VPS Admin's Compose invocation. Leave it unset for `YOUR NAME`.
2. Build using `docker compose -f compose.yaml build --pull`.
3. Start using `docker compose -f compose.yaml up -d`.
4. Check `docker compose -f compose.yaml ps` and `docker compose -f compose.yaml exec -T web wget -q -O - http://127.0.0.1:80/health` (expected `ok`).
5. Point VPS Admin to `vps-admin.yaml`, with the public target `web:80`, on a subdomain. After changing the name, rebuild and recreate `web`.

`PUBLIC_DISPLAY_NAME` is explicitly mapped under `build.args`; it is not a runtime environment variable. The supplied manifest `environment: []` is preserved because no runtime variables are required and no schema for additional VPS Admin variable descriptors was provided. If VPS Admin requires catalog entries for build arguments, its actual descriptor schema is needed to register this key there; the Compose wiring is complete. No undocumented manifest properties were added.

The Docker build pins the Node image by digest and uses a dependency lockfile. The runtime uses Node’s built-in SQLite module. The Angular build may need more memory than the 768 MB runtime limit.

## Checks

- `npm test`: configuration validation and Compose/manifest contract checks.
- `npx playwright install chromium` then `npm run test:e2e`: browser errors, configured name, keyboard power control, overlay pointer behavior, desktop/tablet/mobile/landscape sizing, long-name fitting and reduced motion.
- `PUBLIC_DISPLAY_NAME='Alexandria-Catherine von Hohenlohe' npm run test:e2e`: verify a different name from the actual environment (stop any existing development server first).
- Browser screenshots are written to `artifacts/` and excluded from Git.
- `sh scripts/verify-container.sh`: build the production image, start two isolated Compose projects without host ports, apply the runtime limits, run the browser suite against the image, check security headers and health, recreate the service, and clean up both test projects. Requires Docker access and an installed Playwright Chromium browser.

See `VERIFICATION.md` for checks actually executed and remaining deployment limitations. Contract tests validate the provided baseline, not an unavailable VPS Admin validator. There are no access-control or data-access rules because the page has no accounts, APIs, uploads or stored user data.

## Fonts and design inputs

All ten fonts are self-hosted through pinned Fontsource 5.3.0 packages: UnifrakturCook, Rubik Spray Paint, Permanent Marker, Rubik Wet Paint, Sedgwick Ave Display, Bungee Shade, Rock Salt, Rubik Distressed, Lacquer, and Nosifer. Permanent Marker and Rock Salt use Apache License 2.0; the others use SIL Open Font License 1.1. Their license files are included in `public/licenses/`. Old English Text MT and Georgia are local fallback fonts; Arial and Courier New use the visitor's installed system fonts. No font requests go to external services.

The three supplied references were downloaded and inspected as design inputs. They are not shipped in the website. The conventional HELLO header retains sans-serif typography; the name alternates between Old English, graffiti, marker, and expressive display lettering.
