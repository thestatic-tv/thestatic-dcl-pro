/**
 * ============================================================================
 * thestatic.tv DCL SDK - PRO Tier Template
 * ============================================================================
 *
 * This is the PRO tier template with ALL SDK features:
 * - Video screen with automatic fallback video
 * - Guide UI for browsing channels
 * - Chat UI for real-time messaging
 * - Static Radio's free stations
 * - Admin Panel for video/mod controls (PRO EXCLUSIVE), with Decentraland's own
 *   Live Streaming built in (DCL STREAM, from `offline: { dclStream: true }`)
 * - Visitor tracking and analytics
 * - A live status sign (IN SCENE or OUTSIDE, position, players) and a features board
 *
 * SDK TIERS:
 * - FREE ($0):      Session tracking only
 * - STANDARD ($10): Video + Guide + Chat
 * - PRO ($15):      + Admin Panel - THIS TEMPLATE
 *
 * QUICK START:
 * 1. Get your PRO API key at https://thestatic.tv
 * 2. Replace 'dcls_YOUR_API_KEY_HERE' below with your key
 * 3. npm install
 * 4. npm start
 *
 * NOTE: until you put in your key, the Pro demo key in DELETE_THIS_DEMO.ts
 * runs the scene in a local preview (npm start) only. A deployed scene needs
 * its own Pro key.
 *
 * VIDEO SCREEN SETUP (IMPORTANT):
 * The SDK manages VideoPlayer, but YOU must set up the video texture material.
 * See the main() function for how this works - material MUST be applied
 * AFTER SDK initialization, not at module level.
 *
 * ============================================================================
 */
import {
  engine,
  Transform,
  MeshRenderer,
  MeshCollider,
  Material,
  TextShape,
  Entity,
  pointerEventsSystem,
  InputAction,
  VideoPlayer,
  Billboard,
  BillboardMode,
  PlayerIdentityData,
  TextAlignMode,
  MaterialTransparencyMode,
  executeTask
} from '@dcl/sdk/ecs'
import { Color3, Color4, Vector3, Quaternion } from '@dcl/sdk/math'
import ReactEcs, { ReactEcsRenderer, UiEntity } from '@dcl/sdk/react-ecs'
import { openExternalUrl } from '~system/RestrictedActions'
import {
  StaticTVClient,
  GuideVideo,
  getSceneBounds,
  getParcelRects,
  isPlayerInBounds,
  getPlayerPosition
} from '@thestatic-tv/dcl-sdk'

// Key helper - DELETE DELETE_THIS_DEMO.ts when using your own key
import { getDemoKey } from './DELETE_THIS_DEMO'

// ============================================
// LINKS
// ============================================
const LINKS = {
  site: 'https://thestatic.tv',
  getKey: 'https://thestatic.tv/login',
  github: 'https://github.com/thestatic-tv/thestatic-dcl-pro'
}

// ============================================
// CONFIGURATION - YOUR PRO KEY
// ============================================
// Get your PRO key at: https://thestatic.tv/dashboard
// Replace the placeholder below with your actual key (until then the demo key runs a local preview)
const API_KEY = getDemoKey('dcls_YOUR_API_KEY_HERE')

// ============================================================================
// VIDEO SCREEN SETUP
// ============================================================================
//
// HOW VIDEO SCREENS WORK WITH THE SDK:
//
// 1. YOU create the screen entity (position, scale, mesh - your choice!)
// 2. YOU pass it to SDK via: videoScreen: yourEntity
// 3. SDK creates VideoPlayer and handles: fallback video, stream verification,
//    CONNECTING/OFFLINE states, and video switching from Guide
// 4. YOU apply the video texture material in main() AFTER SDK init
//
// WHY? The SDK only manages VideoPlayer. You control the material appearance
// (emissive glow, roughness, etc). This lets you customize how your screen looks.
//
// ============================================================================

// Create video screen entity (positioned later in scene setup section below)
const videoScreen = engine.addEntity()
const videoScreenFrame = engine.addEntity()
const videoScreenLabel = engine.addEntity()

/**
 * Handle video selection from Guide UI
 *
 * IMPORTANT: The SDK handles video playback automatically!
 * This callback is ONLY for your custom scene logic like:
 * - Updating labels/text
 * - Starting heartbeat tracking
 * - Any other scene-specific behavior
 *
 * DO NOT call VideoPlayer.createOrReplace here - SDK does that for you.
 */
function handleVideoSelect(video: GuideVideo) {
  // Update the label to show current video name
  TextShape.getMutable(videoScreenLabel).text = video.name

  // Tell the guide which video is playing (shows "PLAYING" indicator)
  if (staticTV.guideUI) {
    staticTV.guideUI.currentVideoId = video.id
  }

  // Start heartbeat tracking if available (tracks watch time)
  if (staticTV.heartbeat && video.channelId) {
    staticTV.heartbeat.startWatching(video.channelId)
  }
}

// SDK client - initialized in main()
let staticTV: StaticTVClient

// =============================================================================
// VIDEO PLAYBACK - You control the VideoPlayer
// =============================================================================
function playVideoOnScreen(url: string) {
  VideoPlayer.createOrReplace(videoScreen, {
    src: url,
    playing: true,
    loop: false,
    volume: 0.8
  })
  Material.setPbrMaterial(videoScreen, {
    texture: Material.Texture.Video({ videoPlayerEntity: videoScreen }),
    roughness: 1.0,
    metallic: 0,
    emissiveColor: Color4.White(),
    emissiveIntensity: 0.5,
    emissiveTexture: Material.Texture.Video({ videoPlayerEntity: videoScreen })
  })
}

function stopVideoOnScreen() {
  VideoPlayer.createOrReplace(videoScreen, {
    src: 'https://media.thestatic.tv/fallback-loop.mp4',
    playing: true,
    loop: true,
    volume: 0.5
  })
  Material.setPbrMaterial(videoScreen, {
    texture: Material.Texture.Video({ videoPlayerEntity: videoScreen }),
    roughness: 1.0,
    metallic: 0,
    emissiveColor: Color4.White(),
    emissiveIntensity: 0.5,
    emissiveTexture: Material.Texture.Video({ videoPlayerEntity: videoScreen })
  })
}

// Initialize UI modules when available (Standard/Pro tiers)
// The guide and chat exist once the session's answer names the tier (onFeaturesReady)
async function initializeUI() {
  await staticTV.onFeaturesReady()

  if (staticTV.guideUI) await staticTV.guideUI.init()
  if (staticTV.chatUI) await staticTV.chatUI.init()

  // Update UI elements now that we know the actual SDK tier
  if (!staticTV.isFree) {
    updateUIForPaidMode()
  }
}

// Update UI elements to reflect Standard/Pro mode
function updateUIForPaidMode() {
  const isPro = staticTV.tier === 'pro'

  // Update info panel: everything the tier includes, in two columns (his ask, 2026-12-11): what works in the scene on
  // the left, what thestatic.tv gives the scene's owner on the web on the right
  const mutableInfoTitle = TextShape.getMutable(infoTitle)
  mutableInfoTitle.text = isPro ? 'PRO FEATURES' : 'STANDARD FEATURES'

  const inScene = [
    'Channel Guide - Live streams & videos',
    'Real-time Chat - Talk to viewers',
    'Static Radio - Free music stations',
    'Watch Metrics - Track watch time',
    ...(isPro
      ? [
          'Admin Panel - Play videos & broadcasts',
          'Your Channel - Live on your screen',
          'Moderation - Admins, kick & ban',
          // Decentraland's own Live Streaming (its docs' name: OBS to the scene, the key from its Admin UI), drawn by
          // the SDK as DCL STREAM in ADMIN's VIDEO tab: its own line under the features, a blank line between
          '',
          'DCL Live Streaming - Go live from OBS'
        ]
      : [])
  ]
  // The web side: the dashboard's scene card for every key; the Scene Panel (thestatic.tv/scene/<your scene>, its
  // Video, Broadcast, Mod and Analytics tabs) for a Pro key alone
  const onTheWeb = [
    'Visitor Stats - Visits, time, returns',
    'In Scene Now - Who is here, live',
    'Daily Activity - Day by day',
    ...(isPro ? ['Scene Panel - Run it all from the web', 'Analytics - Top visitors & peak hours'] : [])
  ]

  TextShape.getMutable(infoContent).text = ''
  if (!boardColumnsBuilt) {
    boardColumnsBuilt = true
    boardColumn(BOARD_ROWS.leftX, 'IN YOUR SCENE', COLORS.cyan, inScene)
    boardColumn(BOARD_ROWS.rightX, 'ON THESTATIC.TV', COLORS.magenta, onTheWeb)
    if (isPro) dclLineMarks(BOARD_ROWS.topY - (inScene.length - 1) * BOARD_ROWS.step)
  }

  // The footer carries the try line, under the longer column and above the buttons
  TextShape.getMutable(infoFooter).text = isPro ? 'Click VIDEOS, CHAT, RADIO or ADMIN to try!' : 'Click VIDEOS, CHAT or RADIO to try!'
}

// The features board's columns: one text per row, anchored at its left edge (HQ's leaderboard rows, src/leaderboard.ts),
// so the rows line up. A blank row is a gap.
let boardColumnsBuilt = false
const BOARD_ROWS = { leftX: 4.5, rightX: 8.5, headerY: 4.45, topY: 4.05, step: 0.29, font: 1.35, z: 14.8 }

function boardColumn(x: number, header: string, color: Color4, rows: string[]) {
  boardText(x, BOARD_ROWS.headerY, header, 1.7, color)
  rows.forEach((row, i) => {
    if (row !== '') boardText(x, BOARD_ROWS.topY - i * BOARD_ROWS.step, row, BOARD_ROWS.font, COLORS.white)
  })
}

function boardText(x: number, y: number, text: string, fontSize: number, color: Color4) {
  const row = engine.addEntity()
  Transform.create(row, { position: Vector3.create(x, y, BOARD_ROWS.z) })
  TextShape.create(row, { text, fontSize, textColor: color, textAlign: TextAlignMode.TAM_MIDDLE_LEFT })
}

// The DCL Live Streaming line's marks (his ask, 2026-12-11): Decentraland's logo before it, in the column's margin, and
// an INTEGRATED tag after it, so the line reads as Decentraland's own feature, built into the Admin Panel. The logo is
// Decentraland's own file, from its @dcl/linker-dapp package (Apache-2.0). Planes with no rotation of their own, in
// the text's frame, read the right way round (HQ's radio sign and billboard faces)
function dclLineMarks(y: number) {
  const logo = engine.addEntity()
  Transform.create(logo, {
    position: Vector3.create(BOARD_ROWS.leftX - 0.2, y, BOARD_ROWS.z + 0.05),
    scale: Vector3.create(0.24, 0.24, 1)
  })
  MeshRenderer.setPlane(logo)
  const logoTexture = Material.Texture.Common({ src: 'images/decentraland-logo.png' })
  Material.setPbrMaterial(logo, {
    texture: logoTexture,
    emissiveTexture: logoTexture,
    emissiveColor: Color3.White(),
    emissiveIntensity: 1,
    roughness: 1,
    metallic: 0,
    specularIntensity: 0,
    transparencyMode: MaterialTransparencyMode.MTM_ALPHA_TEST,
    alphaTest: 0.5
  })

  // The tag, just past the line's end (the line runs to about x 7.1 at this size), sized to its word
  const tag = engine.addEntity()
  Transform.create(tag, {
    position: Vector3.create(BOARD_ROWS.leftX + 3.1, y, BOARD_ROWS.z + 0.06),
    scale: Vector3.create(0.78, 0.2, 0.02)
  })
  MeshRenderer.setBox(tag)
  Material.setPbrMaterial(tag, {
    albedoColor: COLORS.magenta,
    emissiveColor: COLORS.magentaGlow,
    emissiveIntensity: 2
  })
  const tagText = engine.addEntity()
  Transform.create(tagText, { position: Vector3.create(BOARD_ROWS.leftX + 3.1, y, BOARD_ROWS.z) })
  TextShape.create(tagText, { text: 'INTEGRATED', fontSize: 0.95, textColor: COLORS.white, textAlign: TextAlignMode.TAM_MIDDLE_CENTER })
}

// ============================================================================
// MAIN ENTRY POINT
// ============================================================================
export function main() {
  // Start with fallback video
  stopVideoOnScreen()

  // Initialize SDK - callbacks give YOU control of video playback
  staticTV = new StaticTVClient({
    apiKey: API_KEY,
    onVideoPlay: (url) => playVideoOnScreen(url),
    onVideoStop: () => stopVideoOnScreen(),
    // Static Radio: a RADIO button and its free stations; nothing plays until a visitor picks one
    // radio: { autoplay: true, station: 'chill' },   // start a station on arrival
    // radio: false,                                  // no radio (a scene with its own)
    guideUI: { onVideoSelect: handleVideoSelect },
    chatUI: { position: 'right' },
    // DCL STREAM in the Admin Panel's VIDEO tab: the OBS server and stream key for Decentraland's own stream (the
    // key comes from Decentraland, for the LAND owner and the scene's DCL admins), and ACTIVATE to play it for
    // everyone here. Keys work only in the deployed scene, never in a local preview. It also turns on offline mode:
    // if thestatic.tv cannot be reached, VIDEOS still offers Decentraland's stream (add videos, slots and admins
    // wallets here for more; the SDK README's "Offline mode" section)
    offline: { dclStream: true }
  })

  // Initialize UI modules (Guide, Chat, Admin Panel)
  initializeUI()

  // The scene's parcels for the IN SCENE row on the status panel
  executeTask(async () => {
    sceneBounds = await getSceneBounds()
  })
}

// ============================================================================
// UI RENDERING (Required for Guide/Chat/Admin panels to appear!)
// ============================================================================
//
// This MUST be outside main() - it's a DCL requirement.
// The SDK provides UI components, but you must render them.
//
// Guide UI (VIDEOS): Channel browser - click videos to play on your screen
// Chat UI (CHAT): Real-time chat with other viewers
// Admin Panel (ADMIN): (PRO TIER) Video/mod controls - included in this template
// Radio (RADIO): Static Radio's free stations (a station picked stops the video; a video pauses it)
// Notices: what the SDK tells visitors (a channel offline, a locked stream, an admin's broadcast)
//
// Your own toolbar buttons start at staticTV.firstSceneSlot, so none lands on ADMIN or RADIO.
//
// ============================================================================
ReactEcsRenderer.setUiRenderer(() => {
  if (!staticTV) return null
  return ReactEcs.createElement(UiEntity, {
    uiTransform: { width: '100%', height: '100%', positionType: 'absolute' },
    children: [
      staticTV.guideUI?.getComponent(),    // Channel browser panel
      staticTV.chatUI?.getComponent(),     // Chat panel
      staticTV.adminPanel?.getComponent(), // Admin Panel (PRO tier)
      staticTV.radioComponent(),           // Static Radio
      staticTV.noticeComponent()           // The SDK's notices
    ].filter(Boolean)
  })
})

// ============================================
// COLORS - thestatic.tv brand palette
// ============================================
const COLORS = {
  cyan: Color4.create(0, 0.9, 0.9, 1),
  cyanGlow: Color4.create(0, 0.4, 0.4, 1),
  darkPanel: Color4.create(0.08, 0.08, 0.1, 1),
  floor: Color4.create(0.05, 0.05, 0.08, 1),
  green: Color4.create(0, 1, 0.5, 1),
  greenGlow: Color4.create(0, 0.5, 0.25, 1),
  red: Color4.create(1, 0.2, 0.2, 1),
  redGlow: Color4.create(0.5, 0.1, 0.1, 1),
  yellow: Color4.create(1, 0.85, 0, 1),
  yellowGlow: Color4.create(0.5, 0.42, 0, 1),
  magenta: Color4.create(1, 0, 0.8, 1),
  magentaGlow: Color4.create(0.5, 0, 0.4, 1),
  white: Color4.create(1, 1, 1, 1)
}

// ============================================
// SCENE SETUP
// ============================================

// Main floor collider (invisible, for walking)
const floorCollider = engine.addEntity()
Transform.create(floorCollider, {
  position: Vector3.create(8, -0.1, 8),
  scale: Vector3.create(16, 0.2, 16)
})
MeshCollider.setBox(floorCollider)

// Visible floor (with collider)
const floor = engine.addEntity()
Transform.create(floor, {
  position: Vector3.create(8, 0, 8),
  scale: Vector3.create(16, 0.1, 16)
})
MeshRenderer.setBox(floor)
MeshCollider.setBox(floor)
Material.setPbrMaterial(floor, { albedoColor: COLORS.floor })

// Grid of dark tiles
const TILE_SIZE = 1.9
const GAP = 0.1
const GRID_START = 1
const GRID_COUNT = 7

for (let row = 0; row < GRID_COUNT; row++) {
  for (let col = 0; col < GRID_COUNT; col++) {
    const tile = engine.addEntity()
    const x = GRID_START + col * (TILE_SIZE + GAP) + TILE_SIZE / 2
    const z = GRID_START + row * (TILE_SIZE + GAP) + TILE_SIZE / 2

    Transform.create(tile, {
      position: Vector3.create(x, 0.05, z),
      scale: Vector3.create(TILE_SIZE, 0.1, TILE_SIZE)
    })
    MeshRenderer.setBox(tile)
    Material.setPbrMaterial(tile, {
      albedoColor: COLORS.darkPanel,
      metallic: 0.8,
      roughness: 0.2
    })
  }
}

// Glowing grid lines (horizontal)
const LINE_HEIGHT = 0.08
for (let i = 0; i <= GRID_COUNT; i++) {
  const lineZ = GRID_START + i * (TILE_SIZE + GAP) - GAP / 2
  const hLine = engine.addEntity()
  Transform.create(hLine, {
    position: Vector3.create(8, LINE_HEIGHT / 2, lineZ),
    scale: Vector3.create(14, LINE_HEIGHT, GAP)
  })
  MeshRenderer.setBox(hLine)
  Material.setPbrMaterial(hLine, {
    albedoColor: COLORS.cyan,
    emissiveColor: COLORS.cyan,
    emissiveIntensity: 3
  })
}

// Glowing grid lines (vertical)
for (let i = 0; i <= GRID_COUNT; i++) {
  const lineX = GRID_START + i * (TILE_SIZE + GAP) - GAP / 2
  const vLine = engine.addEntity()
  Transform.create(vLine, {
    position: Vector3.create(lineX, LINE_HEIGHT / 2, 8),
    scale: Vector3.create(GAP, LINE_HEIGHT, 14)
  })
  MeshRenderer.setBox(vLine)
  Material.setPbrMaterial(vLine, {
    albedoColor: COLORS.cyan,
    emissiveColor: COLORS.cyan,
    emissiveIntensity: 3
  })
}

// Outer edge borders
const EDGE_WIDTH = 0.15
const EDGE_LENGTH = 15

// North edge
const edgeN = engine.addEntity()
Transform.create(edgeN, {
  position: Vector3.create(8, 0.06, 15),
  scale: Vector3.create(EDGE_LENGTH, 0.12, EDGE_WIDTH)
})
MeshRenderer.setBox(edgeN)
Material.setPbrMaterial(edgeN, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyan,
  emissiveIntensity: 4
})

// South edge
const edgeS = engine.addEntity()
Transform.create(edgeS, {
  position: Vector3.create(8, 0.06, 1),
  scale: Vector3.create(EDGE_LENGTH, 0.12, EDGE_WIDTH)
})
MeshRenderer.setBox(edgeS)
Material.setPbrMaterial(edgeS, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyan,
  emissiveIntensity: 4
})

// East edge
const edgeE = engine.addEntity()
Transform.create(edgeE, {
  position: Vector3.create(15, 0.06, 8),
  scale: Vector3.create(EDGE_WIDTH, 0.12, EDGE_LENGTH)
})
MeshRenderer.setBox(edgeE)
Material.setPbrMaterial(edgeE, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyan,
  emissiveIntensity: 4
})

// West edge
const edgeW = engine.addEntity()
Transform.create(edgeW, {
  position: Vector3.create(1, 0.06, 8),
  scale: Vector3.create(EDGE_WIDTH, 0.12, EDGE_LENGTH)
})
MeshRenderer.setBox(edgeW)
Material.setPbrMaterial(edgeW, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyan,
  emissiveIntensity: 4
})

// ============================================
// WELCOME SIGN
// ============================================

// Sign backdrop
const signBack = engine.addEntity()
Transform.create(signBack, {
  position: Vector3.create(8, 3.5, 1),
  scale: Vector3.create(8, 3, 0.15)
})
MeshRenderer.setBox(signBack)
MeshCollider.setBox(signBack)
Material.setPbrMaterial(signBack, {
  albedoColor: COLORS.darkPanel,
  metallic: 0.9,
  roughness: 0.1
})

// Sign border
const signFrame = engine.addEntity()
Transform.create(signFrame, {
  position: Vector3.create(8, 3.5, 0.9),
  scale: Vector3.create(8.2, 3.2, 0.05)
})
MeshRenderer.setBox(signFrame)
Material.setPbrMaterial(signFrame, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyanGlow,
  emissiveIntensity: 2
})

// Main title
const titleText = engine.addEntity()
Transform.create(titleText, {
  position: Vector3.create(8, 4.35, 1.2),
  rotation: Quaternion.fromEulerDegrees(0, 180, 0)
})
TextShape.create(titleText, {
  text: 'thestatic.tv',
  fontSize: 5,
  textColor: COLORS.cyan,
  width: 10
})

// ============================================
// LIVE STATUS (on the welcome sign, under the title)
// ============================================
//
// IN SCENE vs SESSION: the session starts as soon as the scene loads, so it can be ACTIVE while you stand
// outside its parcels (nearby). thestatic.tv counts the visit only once you step inside (the first heartbeat
// that says in scene). The rows show both, your position, and how many players are in the scene or nearby.
//
// Text on the sign faces into the scene (rotated 180), so the visitor's left is +x: the orbs sit at x 10.7.

const SIGN_Z = 1.2
const ROW_SESSION_Y = 3.5
const ROW_LOCATION_Y = 2.95
const ROW_PLAYERS_Y = 2.4

function signText(x: number, y: number, text: string, fontSize: number, color: Color4): Entity {
  const entity = engine.addEntity()
  Transform.create(entity, {
    position: Vector3.create(x, y, SIGN_Z),
    rotation: Quaternion.fromEulerDegrees(0, 180, 0)
  })
  TextShape.create(entity, { text, fontSize, textColor: color, width: 6 })
  return entity
}

function signOrb(y: number): Entity {
  const entity = engine.addEntity()
  Transform.create(entity, {
    position: Vector3.create(10.7, y, SIGN_Z + 0.05),
    scale: Vector3.create(0.25, 0.25, 0.25)
  })
  MeshRenderer.setSphere(entity)
  return entity
}

// Session: green while active, red when not, and how long it has run
const statusOrb = signOrb(ROW_SESSION_Y)
const statusText = signText(9.3, ROW_SESSION_Y, 'SESSION: CONNECTING...', 1.5, COLORS.yellow)
const timerText = signText(6.3, ROW_SESSION_Y, 'TIME: 00:00', 1.5, COLORS.white)

// Location: green in the scene, red outside, and your position in the scene's own coordinates (x, z; one parcel
// is 0 to 16)
const locationOrb = signOrb(ROW_LOCATION_Y)
const locationText = signText(9.3, ROW_LOCATION_Y, 'LOCATION: --', 1.5, COLORS.yellow)
const positionText = signText(6.3, ROW_LOCATION_Y, 'POS: (--, --)', 1.5, COLORS.cyan)

// Players: everyone the scene can see, inside its parcels or nearby
const playersText = signText(8, ROW_PLAYERS_Y, 'PLAYERS: --', 1.4, COLORS.white)

// ============================================
// FLOATING CUBES - Animated decoration
// ============================================

interface FloatingCube {
  entity: Entity
  baseY: number
  offset: number
  speed: number
  rotSpeed: number
}

const floatingCubes: FloatingCube[] = []

const cubePositions = [
  { x: 3, z: 3 },
  { x: 13, z: 3 },
  { x: 3, z: 13 },
  { x: 13, z: 13 }
]

cubePositions.forEach((pos) => {
  const cube = engine.addEntity()
  const baseY = 2 + Math.random() * 2

  Transform.create(cube, {
    position: Vector3.create(pos.x, baseY, pos.z),
    scale: Vector3.create(0.4, 0.4, 0.4),
    rotation: Quaternion.fromEulerDegrees(45, 45, 0)
  })
  MeshRenderer.setBox(cube)
  Material.setPbrMaterial(cube, {
    albedoColor: COLORS.cyan,
    emissiveColor: COLORS.cyanGlow,
    emissiveIntensity: 1.5,
    metallic: 1,
    roughness: 0
  })

  floatingCubes.push({
    entity: cube,
    baseY,
    offset: Math.random() * Math.PI * 2,
    speed: 0.5 + Math.random() * 0.5,
    rotSpeed: 20 + Math.random() * 40
  })
})

// ============================================
// CORNER PILLARS
// ============================================

const pillarPositions = [
  { x: 1.5, z: 1.5 },
  { x: 14.5, z: 1.5 },
  { x: 1.5, z: 14.5 },
  { x: 14.5, z: 14.5 }
]

pillarPositions.forEach(pos => {
  const pillar = engine.addEntity()
  Transform.create(pillar, {
    position: Vector3.create(pos.x, 1.5, pos.z),
    scale: Vector3.create(0.3, 3, 0.3)
  })
  MeshRenderer.setBox(pillar)
  MeshCollider.setBox(pillar)
  Material.setPbrMaterial(pillar, {
    albedoColor: COLORS.darkPanel,
    metallic: 0.9,
    roughness: 0.1
  })

  const pillarLight = engine.addEntity()
  Transform.create(pillarLight, {
    position: Vector3.create(pos.x, 3.1, pos.z),
    scale: Vector3.create(0.35, 0.1, 0.35)
  })
  MeshRenderer.setBox(pillarLight)
  Material.setPbrMaterial(pillarLight, {
    albedoColor: COLORS.cyan,
    emissiveColor: COLORS.cyanGlow,
    emissiveIntensity: 4
  })
})

// ============================================
// FLOATING HOLOGRAM - Center piece
// ============================================

// Hologram text - billboards to always face player
const hologramText = engine.addEntity()
const hologramBaseY = 1.8
Transform.create(hologramText, {
  position: Vector3.create(8, hologramBaseY, 8)
})
TextShape.create(hologramText, {
  text: 'thestatic.tv',
  fontSize: 5,
  textColor: COLORS.cyan,
  width: 12
})
Billboard.create(hologramText, { billboardMode: BillboardMode.BM_Y })

// Glowing halo behind text
const textGlow = engine.addEntity()
Transform.create(textGlow, {
  position: Vector3.create(8, hologramBaseY, 8),
  scale: Vector3.create(3, 0.8, 0.05)
})
MeshRenderer.setBox(textGlow)
Material.setPbrMaterial(textGlow, {
  albedoColor: COLORS.cyanGlow,
  emissiveColor: COLORS.cyan,
  emissiveIntensity: 2,
  transparencyMode: 2
})
Billboard.create(textGlow, { billboardMode: BillboardMode.BM_Y })

// Sparkle particles orbiting text
interface Sparkle {
  entity: Entity
  angle: number
  radius: number
  speed: number
  yOffset: number
}

const sparkles: Sparkle[] = []
for (let i = 0; i < 6; i++) {
  const sparkle = engine.addEntity()
  const angle = (i / 6) * Math.PI * 2
  const radius = 1.2 + Math.random() * 0.3

  Transform.create(sparkle, {
    position: Vector3.create(8, hologramBaseY, 8),
    scale: Vector3.create(0.08, 0.08, 0.08)
  })
  MeshRenderer.setSphere(sparkle)
  Material.setPbrMaterial(sparkle, {
    albedoColor: i % 2 === 0 ? COLORS.cyan : COLORS.magenta,
    emissiveColor: i % 2 === 0 ? COLORS.cyan : COLORS.magenta,
    emissiveIntensity: 8
  })

  sparkles.push({
    entity: sparkle,
    angle,
    radius,
    speed: 0.8 + Math.random() * 0.4,
    yOffset: (Math.random() - 0.5) * 0.4
  })
}

// Invisible clickable area for entire hologram
const hologramClickArea = engine.addEntity()
Transform.create(hologramClickArea, {
  position: Vector3.create(8, 1.2, 8),
  scale: Vector3.create(2, 2, 2)
})
MeshCollider.setBox(hologramClickArea)
pointerEventsSystem.onPointerDown(
  { entity: hologramClickArea, opts: { button: InputAction.IA_POINTER, hoverText: 'Visit thestatic.tv' } },
  () => { openExternalUrl({ url: LINKS.site }) }
)

// Stack of animated discs - anti-gravity tail effect
interface HoloDisc {
  entity: Entity
  baseY: number
  index: number
}

const holoDiscs: HoloDisc[] = []
const discCount = 5
const discStartY = 1.3
const discSpacing = 0.25

for (let i = 0; i < discCount; i++) {
  const disc = engine.addEntity()
  const scale = 1.5 - (i * 0.25) // Gets smaller going down
  const y = discStartY - (i * discSpacing)
  const color = i % 2 === 0 ? COLORS.cyan : COLORS.magenta

  Transform.create(disc, {
    position: Vector3.create(8, y, 8),
    scale: Vector3.create(scale, 0.02, scale)
  })
  MeshRenderer.setCylinder(disc)
  Material.setPbrMaterial(disc, {
    albedoColor: color,
    emissiveColor: color,
    emissiveIntensity: 3
  })

  holoDiscs.push({ entity: disc, baseY: y, index: i })
}

// ============================================
// AMBIENT GLOW ORBS - Floating atmosphere
// ============================================

interface GlowOrb {
  entity: Entity
  baseY: number
  offset: number
  pulseSpeed: number
}

const glowOrbs: GlowOrb[] = []

// Different colors for variety
const orbConfigs = [
  { x: 5, y: 4, z: 5, color: COLORS.magenta, glow: COLORS.magentaGlow },
  { x: 11, y: 3.5, z: 11, color: COLORS.yellow, glow: COLORS.yellowGlow },
  { x: 4, y: 5, z: 12, color: COLORS.green, glow: COLORS.greenGlow }
]

orbConfigs.forEach((cfg, i) => {
  const orb = engine.addEntity()
  Transform.create(orb, {
    position: Vector3.create(cfg.x, cfg.y, cfg.z),
    scale: Vector3.create(0.15, 0.15, 0.15)
  })
  MeshRenderer.setSphere(orb)
  Material.setPbrMaterial(orb, {
    albedoColor: cfg.color,
    emissiveColor: cfg.color,
    emissiveIntensity: 5
  })

  glowOrbs.push({
    entity: orb,
    baseY: cfg.y,
    offset: i * 2,
    pulseSpeed: 1.5 + Math.random() * 0.5
  })
})

// ============================================
// INFO DISPLAY
// ============================================

// Info panel background
// Taller and wider than it was (2026-12-11, his "expand the board", then "looks squashed"): two feature columns at a
// readable size, and the try line above GET API KEY and GET CODE, which overlap the board's foot (y 0.3 to 0.9)
const infoPanelBack = engine.addEntity()
Transform.create(infoPanelBack, {
  position: Vector3.create(8, 3, 15),
  scale: Vector3.create(8.4, 5, 0.1)
})
MeshRenderer.setBox(infoPanelBack)
MeshCollider.setBox(infoPanelBack)
Material.setPbrMaterial(infoPanelBack, {
  albedoColor: COLORS.darkPanel,
  metallic: 0.8,
  roughness: 0.2
})

// Info panel frame
const infoPanelFrame = engine.addEntity()
Transform.create(infoPanelFrame, {
  position: Vector3.create(8, 3, 15.1),
  scale: Vector3.create(8.6, 5.2, 0.05)
})
MeshRenderer.setBox(infoPanelFrame)
Material.setPbrMaterial(infoPanelFrame, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyanGlow,
  emissiveIntensity: 2
})

// Info title
const infoTitle = engine.addEntity()
Transform.create(infoTitle, {
  position: Vector3.create(8, 5, 14.8),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
TextShape.create(infoTitle, {
  text: 'KNOW YOUR AUDIENCE',
  fontSize: 2.5,
  textColor: COLORS.cyan,
  width: 20,
  height: 2
})

// Info content
const infoContent = engine.addEntity()
Transform.create(infoContent, {
  position: Vector3.create(8, 3.2, 14.8),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
TextShape.create(infoContent, {
  text: 'See who visits your scene LIVE\nTrack new vs returning visitors\nMeasure engagement & dwell time\nAll data in your dashboard',
  fontSize: 1.6,
  textColor: COLORS.white,
  width: 20,
  height: 4
})

// Info footer
const infoFooter = engine.addEntity()
Transform.create(infoFooter, {
  position: Vector3.create(8, 1.2, 14.8),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
TextShape.create(infoFooter, {
  text: 'Click buttons below to get started!',
  fontSize: 1.4,
  textColor: COLORS.white,
  width: 20,
  height: 2
})

// ============================================
// CLICKABLE LINK BUTTONS
// ============================================

// Dashboard button
const dashboardButton = engine.addEntity()
Transform.create(dashboardButton, {
  position: Vector3.create(6.5, 0.6, 14.85),
  scale: Vector3.create(2.5, 0.6, 0.1)
})
MeshRenderer.setBox(dashboardButton)
MeshCollider.setBox(dashboardButton)
Material.setPbrMaterial(dashboardButton, {
  albedoColor: COLORS.green,
  emissiveColor: COLORS.greenGlow,
  emissiveIntensity: 2
})

const dashboardButtonText = engine.addEntity()
Transform.create(dashboardButtonText, {
  position: Vector3.create(6.5, 0.6, 14.7),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
TextShape.create(dashboardButtonText, {
  text: 'GET API KEY',
  fontSize: 1.5,
  textColor: COLORS.darkPanel,
  width: 10,
  height: 2
})

pointerEventsSystem.onPointerDown(
  { entity: dashboardButton, opts: { button: InputAction.IA_POINTER, hoverText: 'Get your API key' } },
  () => {
    openExternalUrl({ url: LINKS.getKey })
  }
)

// GitHub button
const githubButton = engine.addEntity()
Transform.create(githubButton, {
  position: Vector3.create(9.5, 0.6, 14.85),
  scale: Vector3.create(2.5, 0.6, 0.1)
})
MeshRenderer.setBox(githubButton)
MeshCollider.setBox(githubButton)
Material.setPbrMaterial(githubButton, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyanGlow,
  emissiveIntensity: 2
})

const githubButtonText = engine.addEntity()
Transform.create(githubButtonText, {
  position: Vector3.create(9.5, 0.6, 14.7),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
TextShape.create(githubButtonText, {
  text: 'GET CODE',
  fontSize: 1.5,
  textColor: COLORS.darkPanel,
  width: 10,
  height: 2
})

pointerEventsSystem.onPointerDown(
  { entity: githubButton, opts: { button: InputAction.IA_POINTER, hoverText: 'View on GitHub' } },
  () => {
    openExternalUrl({ url: LINKS.github })
  }
)

// ============================================================================
// VIDEO SCREEN (Right side)
// ============================================================================
//
// YOUR VIDEO SCREEN SETUP - Customize position, size, and orientation!
//
// IMPORTANT: Notice we only set up Transform, MeshRenderer, and MeshCollider here.
// The Material with video texture is applied in main() AFTER SDK init.
// This is required because VideoPlayer must exist before we can reference it.
//
// TO USE YOUR OWN SCREEN:
// 1. Create entity: const myScreen = engine.addEntity()
// 2. Add Transform (position, scale, rotation - your choice)
// 3. Add MeshRenderer.setPlane() or MeshRenderer.setBox()
// 4. Pass to SDK: videoScreen: myScreen
// 5. Apply Material in main() after SDK init (see main() function above)
//
// ============================================================================

// Screen backdrop/frame (decorative, not required)
Transform.create(videoScreenFrame, {
  position: Vector3.create(14.95, 3, 8),
  scale: Vector3.create(0.15, 4.2, 7.5),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
MeshRenderer.setBox(videoScreenFrame)
Material.setPbrMaterial(videoScreenFrame, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyanGlow,
  emissiveIntensity: 2
})

// *** THE VIDEO SCREEN ENTITY ***
// East wall facing west - same scale pattern as STANDARD, rotated 90 degrees
Transform.create(videoScreen, {
  position: Vector3.create(14.85, 3, 8),
  scale: Vector3.create(7.2, 4.05, 0.01),  // width, height, depth (same as STANDARD)
  rotation: Quaternion.fromEulerDegrees(0, 90, 0)  // rotate to face west
})
MeshRenderer.setBox(videoScreen)
MeshCollider.setBox(videoScreen)

// Video label background
const videoScreenLabelBg = engine.addEntity()
Transform.create(videoScreenLabelBg, {
  position: Vector3.create(14.85, 0.7, 8),
  scale: Vector3.create(0.1, 0.6, 4),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
MeshRenderer.setBox(videoScreenLabelBg)
Material.setPbrMaterial(videoScreenLabelBg, {
  albedoColor: COLORS.darkPanel,
  metallic: 0.8,
  roughness: 0.2
})

// Video label
Transform.create(videoScreenLabel, {
  position: Vector3.create(14.75, 0.7, 8),
  rotation: Quaternion.fromEulerDegrees(0, 90, 0)
})
TextShape.create(videoScreenLabel, {
  text: 'Click VIDEOS to browse channels',
  fontSize: 1.5,
  textColor: COLORS.cyan,
  width: 10,
  height: 2
})

// ============================================
// STATS PANEL (Left side)
// ============================================

// Stats panel background
const statsPanelBack = engine.addEntity()
Transform.create(statsPanelBack, {
  position: Vector3.create(1.1, 2.5, 8),
  scale: Vector3.create(0.1, 3, 4),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
MeshRenderer.setBox(statsPanelBack)
MeshCollider.setBox(statsPanelBack)
Material.setPbrMaterial(statsPanelBack, {
  albedoColor: COLORS.darkPanel,
  metallic: 0.8,
  roughness: 0.2
})

// Stats panel frame
const statsPanelFrame = engine.addEntity()
Transform.create(statsPanelFrame, {
  position: Vector3.create(1.0, 2.5, 8),
  scale: Vector3.create(0.05, 3.2, 4.2),
  rotation: Quaternion.fromEulerDegrees(0, 0, 0)
})
MeshRenderer.setBox(statsPanelFrame)
Material.setPbrMaterial(statsPanelFrame, {
  albedoColor: COLORS.cyan,
  emissiveColor: COLORS.cyanGlow,
  emissiveIntensity: 2
})

// Stats title
const statsTitle = engine.addEntity()
Transform.create(statsTitle, {
  position: Vector3.create(1.3, 3.5, 8),
  rotation: Quaternion.fromEulerDegrees(0, 270, 0)
})
TextShape.create(statsTitle, {
  text: 'TODAY\'S STATS',
  fontSize: 2,
  textColor: COLORS.cyan,
  width: 20,
  height: 2
})

// Visitors count text
const visitorsText = engine.addEntity()
Transform.create(visitorsText, {
  position: Vector3.create(1.3, 2.8, 8),
  rotation: Quaternion.fromEulerDegrees(0, 270, 0)
})
TextShape.create(visitorsText, {
  text: 'Visitors: --',
  fontSize: 1.8,
  textColor: COLORS.white,
  width: 20,
  height: 2
})

// Sessions count text
const sessionsText = engine.addEntity()
Transform.create(sessionsText, {
  position: Vector3.create(1.3, 2.2, 8),
  rotation: Quaternion.fromEulerDegrees(0, 270, 0)
})
TextShape.create(sessionsText, {
  text: 'Sessions: --',
  fontSize: 1.8,
  textColor: COLORS.white,
  width: 20,
  height: 2
})

// Your visitor number text
const visitorNumText = engine.addEntity()
Transform.create(visitorNumText, {
  position: Vector3.create(1.3, 1.5, 8),
  rotation: Quaternion.fromEulerDegrees(0, 270, 0)
})
TextShape.create(visitorNumText, {
  text: 'You are visitor #--',
  fontSize: 1.5,
  textColor: COLORS.green,
  width: 20,
  height: 2
})

// ============================================
// ANIMATION SYSTEM
// ============================================

let time = 0
let sessionTime = 0
let lastTimerUpdate = 0
let lastStatsFetch = 0
let statsFetched = false

engine.addSystem((dt: number) => {
  time += dt

  // Track session time when active
  if (staticTV.session?.isSessionActive()) {
    sessionTime += dt
  }

  // Animate floating cubes
  floatingCubes.forEach(cube => {
    const transform = Transform.getMutable(cube.entity)

    // Float up and down
    transform.position.y = cube.baseY + Math.sin(time * cube.speed + cube.offset) * 0.5

    // Rotate
    const currentRot = Quaternion.toEulerAngles(transform.rotation)
    transform.rotation = Quaternion.fromEulerDegrees(
      currentRot.x,
      currentRot.y + dt * cube.rotSpeed,
      currentRot.z
    )
  })

  // Animate hologram - text follows disc motion but billboards
  const rotationSpeed = 20 // degrees per second
  const baseRotation = time * rotationSpeed

  // Text bobs with the top disc but billboards to face player
  const textWave = Math.sin(time * 2) * 0.15
  const holoTextTransform = Transform.getMutable(hologramText)
  holoTextTransform.position.y = hologramBaseY + textWave

  // Animate disc stack - wave/anti-gravity tail effect
  holoDiscs.forEach(disc => {
    const transform = Transform.getMutable(disc.entity)
    // Wave cascades down through discs
    const waveOffset = disc.index * 0.4
    const wave = Math.sin(time * 2 - waveOffset) * 0.15
    transform.position.y = disc.baseY + wave

    // All discs rotate together
    transform.rotation = Quaternion.fromEulerDegrees(0, baseRotation, 0)
  })

  // Animate sparkles - orbit around text
  sparkles.forEach(sparkle => {
    const transform = Transform.getMutable(sparkle.entity)
    sparkle.angle += dt * sparkle.speed
    transform.position.x = 8 + Math.cos(sparkle.angle) * sparkle.radius
    transform.position.z = 8 + Math.sin(sparkle.angle) * sparkle.radius
    transform.position.y = hologramBaseY + sparkle.yOffset + textWave
  })

  // Animate text glow - pulse intensity
  const glowTransform = Transform.getMutable(textGlow)
  glowTransform.position.y = hologramBaseY + textWave
  const glowPulse = 1 + Math.sin(time * 3) * 0.1
  glowTransform.scale.x = 3 * glowPulse
  glowTransform.scale.y = 0.8 * glowPulse

  // Animate glow orbs - gentle float and pulse
  glowOrbs.forEach(orb => {
    const transform = Transform.getMutable(orb.entity)
    transform.position.y = orb.baseY + Math.sin(time * orb.pulseSpeed + orb.offset) * 0.3

    // Pulse size
    const pulse = 0.12 + Math.sin(time * orb.pulseSpeed * 2 + orb.offset) * 0.05
    transform.scale = Vector3.create(pulse, pulse, pulse)
  })

  // Update status and timer (throttle to every 0.5 seconds)
  if (time - lastTimerUpdate > 0.5) {
    lastTimerUpdate = time
    updateStatus()
    updateTimer()
  }

  // Fetch stats once session is active, then every 30 seconds
  if (staticTV.session?.isSessionActive() && (time - lastStatsFetch > 30 || !statsFetched)) {
    lastStatsFetch = time
    statsFetched = true
    fetchAndDisplayStats()
  }
})

// ============================================
// STATUS UPDATE
// ============================================

function updateStatus() {
  const isActive = staticTV.session?.isSessionActive() ?? false

  // Update orb color
  Material.setPbrMaterial(statusOrb, {
    albedoColor: isActive ? COLORS.green : COLORS.red,
    emissiveColor: isActive ? COLORS.greenGlow : COLORS.redGlow,
    emissiveIntensity: 3
  })

  // Update status text
  const mutableText = TextShape.getMutable(statusText)
  mutableText.text = isActive ? 'SESSION: ACTIVE' : 'SESSION: INACTIVE'
  mutableText.textColor = isActive ? COLORS.green : COLORS.red

  updateLocation()
}

// The scene's parcels, read once at start (the SDK's own in-scene check, the one its session uses)
let sceneBounds: Awaited<ReturnType<typeof getSceneBounds>> = null

function updateLocation() {
  const pos = getPlayerPosition()
  const inScene = sceneBounds !== null && isPlayerInBounds(sceneBounds)

  Material.setPbrMaterial(locationOrb, {
    albedoColor: inScene ? COLORS.green : COLORS.red,
    emissiveColor: inScene ? COLORS.greenGlow : COLORS.redGlow,
    emissiveIntensity: 3
  })

  const mutableLocation = TextShape.getMutable(locationText)
  mutableLocation.text = inScene ? 'LOCATION: IN SCENE' : 'LOCATION: OUTSIDE'
  mutableLocation.textColor = inScene ? COLORS.green : COLORS.red

  if (pos) {
    TextShape.getMutable(positionText).text = `POS: (${pos.x.toFixed(0)}, ${pos.z.toFixed(0)})`
  }

  // Every player the scene can see: in its parcels, or nearby. You are counted by the same check as the row above.
  let playersIn = inScene ? 1 : 0
  let playersNearby = inScene ? 0 : 1
  for (const [entity, , transform] of engine.getEntitiesWith(PlayerIdentityData, Transform)) {
    if (entity === engine.PlayerEntity) continue
    if (inParcels(transform.position)) playersIn++
    else playersNearby++
  }
  TextShape.getMutable(playersText).text = `PLAYERS: ${playersIn} IN SCENE, ${playersNearby} NEARBY`
}

// A position inside the scene's parcels, with the SDK's half-meter margin at the edges
function inParcels(p: { x: number; z: number }): boolean {
  return getParcelRects().some(
    (r) => p.x >= r.minX - 0.5 && p.x <= r.maxX + 0.5 && p.z >= r.minZ - 0.5 && p.z <= r.maxZ + 0.5
  )
}

function updateTimer() {
  const minutes = Math.floor(sessionTime / 60)
  const seconds = Math.floor(sessionTime % 60)
  const timeStr = `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`

  const mutableTimer = TextShape.getMutable(timerText)
  mutableTimer.text = `TIME: ${timeStr}`
}

async function fetchAndDisplayStats() {
  if (!staticTV.session) return
  try {
    const stats = await staticTV.session.getStats()
    if (stats) {
      // Update visitors text
      const mutableVisitors = TextShape.getMutable(visitorsText)
      mutableVisitors.text = `Visitors: ${stats.uniqueVisitors}`

      // Update sessions text
      const mutableSessions = TextShape.getMutable(sessionsText)
      mutableSessions.text = `Sessions: ${stats.totalSessions}`

      // Update visitor number
      const mutableVisitorNum = TextShape.getMutable(visitorNumText)
      if (stats.visitorNumber) {
        mutableVisitorNum.text = `You are visitor #${stats.visitorNumber}`
        mutableVisitorNum.textColor = COLORS.green
      } else if (stats.isFirstVisitor) {
        mutableVisitorNum.text = 'You are the first visitor!'
        mutableVisitorNum.textColor = COLORS.cyan
      } else {
        mutableVisitorNum.text = 'Welcome!'
        mutableVisitorNum.textColor = COLORS.white
      }
    }
  } catch (error) {
    // Stats fetch failed silently
  }
}
