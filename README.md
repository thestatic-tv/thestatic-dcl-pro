# TheStatic.tv DCL SDK - PRO Tier Template

PRO tier template with ALL SDK features: video screen, Guide UI, Chat, and **Admin Panel** for your Decentraland scene.

## What This Example Shows

- **Video Screen** - Stream video with automatic fallback
- **Guide UI** - Browse channels and select videos (the VIDEOS button)
- **Chat UI** - Real-time messaging with other viewers
- **Static Radio** - Free radio stations (the RADIO button)
- **Admin Panel** - Video/mod controls (PRO EXCLUSIVE)
- **DCL Live Streaming** - Decentraland's own OBS stream, built into the Admin Panel as DCL STREAM (below)
- **Visitor Tracking** - Session analytics included
- **Live status** - the welcome sign shows the session, the time, IN SCENE or OUTSIDE with your position, and the players in and near the scene (the SDK's `getSceneBounds` and `isPlayerInBounds`)
- **Features board** - two columns, what the tier gives you in the scene and on thestatic.tv
- **On thestatic.tv** - your dashboard's visitor stats for the scene (who is in it now, visits, time, returns, day by day), and with Pro the Scene Panel at thestatic.tv/scene/your-scene: the Admin Panel's video, broadcast and moderation controls in your browser, plus visitor analytics (top visitors, peak hours)

## SDK Tiers

| Tier | Price | Features |
|------|-------|----------|
| **FREE** | $0 | Session tracking only |
| **STANDARD** | $10/mo | Video + Guide + Chat |
| **PRO** | $15/mo | + Admin Panel - THIS TEMPLATE |

## Quick Start

```bash
npm install
npm start
```

The scene works in a local preview right away with a Pro demo key (in `DELETE_THIS_DEMO.ts`): the Guide, Chat and the Admin Panel show, and Admin Panel changes are not kept. A deployed scene needs its own Pro key, which you get at [thestatic.tv/dashboard](https://thestatic.tv/dashboard): the demo key is refused outside a preview.

## Add Your Key

Open `src/index.ts` and replace the placeholder:

```typescript
staticTV = new StaticTVClient({
  apiKey: 'dcls_YOUR_API_KEY_HERE',  // Get from thestatic.tv
  onVideoPlay: (url) => playVideoOnScreen(url),
  onVideoStop: () => stopVideoOnScreen(),
  guideUI: { onVideoSelect: handleVideoSelect },
  chatUI: { position: 'right' },
  offline: { dclStream: true }  // DCL STREAM in the Admin Panel, and offline mode
})
```

## Admin Panel (PRO Feature)

The Admin Panel gives you in-scene controls:
- Play a video or link for everyone, save slots 1-5, send broadcasts
- Your own thestatic.tv channel on the screen
- Moderation: scene admins, kick and ban
- DCL STREAM (Decentraland's Live Streaming): the OBS server and stream key for Decentraland's own stream, and ACTIVATE to play it for everyone here. Decentraland gives the key to the LAND owner and the scene's DCL admins, and only in the deployed scene, never in a local preview. `offline: { dclStream: true }` turns it on, and with it offline mode: if thestatic.tv cannot be reached, VIDEOS still offers Decentraland's stream (the SDK README's "Offline mode").

To render the Admin Panel, include it in your UI renderer:

```typescript
ReactEcsRenderer.setUiRenderer(() => {
  if (!staticTV) return null
  return ReactEcs.createElement(UiEntity, {
    uiTransform: { width: '100%', height: '100%', positionType: 'absolute' },
    children: [
      staticTV.guideUI?.getComponent(),
      staticTV.chatUI?.getComponent(),
      staticTV.adminPanel?.getComponent(), // PRO tier only
      staticTV.radioComponent(),           // Static Radio
      staticTV.noticeComponent()           // the SDK's notices
    ].filter(Boolean)
  })
})
```

## Static Radio

Standard and Pro scenes get a **RADIO** button with Static Radio's free stations. Nothing plays on
arrival: a visitor picks a station. A station picked stops the video, and a video started pauses
the radio until it ends. The radio plays on the deployed scene registered to your key; a local
preview shows the panel and says so.

```typescript
staticTV = new StaticTVClient({
  apiKey: 'dcls_YOUR_API_KEY_HERE',
  // radio: { autoplay: true, station: 'chill' },  // start a station on arrival
  // radio: false,                                 // no radio at all (a scene with its own)
  ...
})
```

Your own toolbar buttons start at `staticTV.firstSceneSlot`, so none lands on RADIO.

## Project Structure

```
thestatic-dcl-pro/
├── src/
│   ├── index.ts              # Your scene entry point
│   └── DELETE_THIS_DEMO.ts   # Demo key - DELETE when using your own key
├── images/
│   ├── decentraland-logo.png   # Decentraland's logo, on the board's DCL Live Streaming line
│   └── scene-thumbnail.png
├── scene.json         # Scene metadata
└── package.json       # Dependencies
```

## Commands

| Command | Description |
|---------|-------------|
| `npm start` | Run locally in preview mode |
| `npm run build` | Build for production |
| `npm run deploy` | Deploy to Decentraland |
| `npm run deploy:test` | Deploy to a Decentraland World (needs a World name you own in `scene.json`; none is set) |

## Tier Comparison

| Feature | Free | Standard | Pro (This) |
|---------|------|----------|------------|
| Session Tracking | Yes | Yes | Yes |
| Video Screen | No | Yes | Yes |
| Guide UI | No | Yes | Yes |
| Chat UI | No | Yes | Yes |
| Static Radio | No | Yes | Yes |
| Admin Panel | No | No | Yes |
| DCL Live Streaming (in the Admin Panel) | No | No | Yes |
| Visitor stats on your thestatic.tv dashboard | Yes | Yes | Yes |
| Scene Panel on thestatic.tv (the Admin Panel in your browser, visitor analytics) | No | No | Yes |

## Other Templates

| Template | Tier | Features |
|----------|------|----------|
| **[Free](https://github.com/thestatic-tv/thestatic-dcl-free)** | FREE | Session tracking only |
| **[Standard](https://github.com/thestatic-tv/thestatic-dcl-standard)** | STANDARD | Video + Guide + Chat |

## Resources

- [Get API Key](https://thestatic.tv/dashboard)
- [SDK on npm](https://www.npmjs.com/package/@thestatic-tv/dcl-sdk)
- [thestatic.tv](https://thestatic.tv)
