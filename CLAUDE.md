# CLAUDE.md: TheStatic.tv PRO tier template

Notes for an AI assistant (or you) working in a clone of this template. The README is the full walkthrough.

## What this is

A starter Decentraland scene (SDK 7) connected to [thestatic.tv](https://thestatic.tv) through the [`@thestatic-tv/dcl-sdk`](https://www.npmjs.com/package/@thestatic-tv/dcl-sdk) package on its PRO tier: everything in Standard (a video screen fed by thestatic.tv's channels, the Guide UI, the Chat UI, Static Radio's free stations, watch time, visitor analytics) plus the in-scene **Admin Panel**, the scene owner's video and moderation controls, with Decentraland's own Live Streaming built in (DCL STREAM), and on thestatic.tv the Scene Panel (the same controls in a browser, and visitor analytics).

## Files

- `src/index.ts`: the scene. It builds the screen, plays what the SDK hands it and draws the SDK's UI, the Admin Panel included.
- `src/DELETE_THIS_DEMO.ts`: the Pro demo key, so a local preview shows the Guide, Chat and the Admin Panel before you have a key (Admin Panel changes made with it are not kept; it is refused outside a preview). When you add your own key, delete it and its import in `index.ts`, and pass your key to `StaticTVClient` directly.
- `images/decentraland-logo.png`: Decentraland's logo (from its `@dcl/linker-dapp` package, Apache-2.0), on the features board's DCL Live Streaming line.
- `scene.json`: parcels, spawn point, title. `package.json`: the SDK and Decentraland's tools.
- Code style: the Prettier settings in `package.json` (no semicolons, single quotes).

## How the SDK is wired

```typescript
staticTV = new StaticTVClient({
  apiKey: API_KEY,  // your Pro key: the tier comes from the key, not the prefix
  onVideoPlay: (url) => playVideoOnScreen(url),  // also what turns the Admin Panel on (or videoScreen, a sceneId, enableProFeatures())
  onVideoStop: () => stopVideoOnScreen(),
  guideUI: { onVideoSelect: handleVideoSelect },
  chatUI: { position: 'right' },
  offline: { dclStream: true }  // DCL STREAM in the Admin Panel's VIDEO tab, and offline mode
})
```

- The scene owns the screen: the SDK says what to play through `onVideoPlay` and `onVideoStop`. With the key alone, a guide pick plays nowhere and there is no Admin Panel.
- The guide and chat exist only once the session's answer names the tier, so `initializeUI()` waits for `staticTV.onFeaturesReady()` before it starts them.
- `ReactEcsRenderer.setUiRenderer` draws `staticTV.guideUI`, `staticTV.chatUI`, `staticTV.adminPanel`, `staticTV.radioComponent()` and `staticTV.noticeComponent()`; without it none of them appear.
- Static Radio is on for a Standard or Pro key: nothing plays until a visitor picks a station, a pick stops the video and a video pauses the radio. `radio: { autoplay: true, station: 'chill' }` starts one on arrival; `radio: false` turns it off. It plays only on the deployed scene registered to the key.
- DCL STREAM (the Admin Panel's VIDEO tab; Decentraland calls it Live Streaming) is the OBS server and stream key for Decentraland's own stream, with ACTIVATE to play it for everyone here. It is drawn only with `offline: { dclStream: true }`, which also turns on offline mode. Decentraland gives the key to the LAND owner and the scene's DCL admins, in the deployed scene only: a local preview says so.
- Your own toolbar buttons start at `staticTV.firstSceneSlot`, so none lands on ADMIN or RADIO.

## Run it

```bash
npm install
npm start              # local preview; the demo key works until you add yours
npm run build          # production build
npm run deploy         # deploy to Decentraland
```

## Your key

1. Get a key at [thestatic.tv/dashboard](https://thestatic.tv/dashboard) (the DCL Scenes tab) and upgrade it to Pro (new keys start free; Pro is paid). Every key starts with `dcls_`; the tier is set on the key and returned when the session starts. A `dclk_` key is a legacy channel key: it never gets Pro and counts no watch time or likes, so use a `dcls_` scene key.
2. Put it in `src/index.ts` (the `API_KEY` line) in place of `dcls_YOUR_API_KEY_HERE`.
3. Register the scene's parcel (or its World name) on the dashboard. The Admin Panel, chat, watch time and likes are signed requests that thestatic.tv checks against the scene deployed where you registered it; without the registration none of them work.

## Deploy

- `npm run deploy` publishes to the parcels in `scene.json` (`0,0` here). Set them to land you own or may deploy to first.
- `npm run deploy:test` deploys to Decentraland Worlds instead, and needs a World name you own in `scene.json` (`"worldConfiguration": { "name": "yourname.dcl.eth" }`). The template sets none.

## SDK docs

The SDK's README is its documentation, the Admin Panel's features among them: on its npm page, https://www.npmjs.com/package/@thestatic-tv/dcl-sdk, and after `npm install` at `node_modules/@thestatic-tv/dcl-sdk/README.md` (its types in `dist/index.d.ts` beside it). Tiers and pricing: [thestatic.tv/info](https://thestatic.tv/info).

## Other tiers

| Template | Has |
|---|---|
| [Free](https://github.com/thestatic-tv/thestatic-dcl-free) | Visitor tracking only |
| [Standard](https://github.com/thestatic-tv/thestatic-dcl-standard) | Video screen, Guide UI, Chat |
