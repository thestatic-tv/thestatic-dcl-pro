/**
 * ===========================================================================
 *    DELETE THIS ENTIRE FILE WHEN BUILDING YOUR OWN SCENE
 * ===========================================================================
 *
 * This file contains the PRO demo API key, so the template shows its Pro
 * features (the Guide, Chat and the Admin Panel) in a local preview before you
 * have a key of your own.
 *
 * The demo key works in a local preview only (npm start). A deployed scene
 * needs its own key: the demo key is refused there, and nothing it does
 * reaches anyone's dashboard. Admin Panel changes made with it are not kept.
 *
 * Get your key at https://thestatic.tv/dashboard, put it in index.ts, then
 * delete this file and its import in index.ts.
 *
 * ===========================================================================
 */

// ===========================================================================
// DEMO KEY - Delete getDemoKey and just use your key directly in index.ts
// ===========================================================================

// Base64 decoder (no external dependencies)
const decodeB64 = (s: string): string => {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
  let r = ''
  for (let i = 0; i < s.length; i += 4) {
    const a = chars.indexOf(s[i]), b = chars.indexOf(s[i + 1])
    const c = chars.indexOf(s[i + 2]), d = chars.indexOf(s[i + 3])
    r += String.fromCharCode((a << 2) | (b >> 4))
    if (c !== -1) r += String.fromCharCode(((b & 15) << 4) | (c >> 2))
    if (d !== -1) r += String.fromCharCode(((c & 3) << 6) | d)
  }
  return r
}

// Demo key configuration (obfuscated) - PRO tier
const demoConfig = {
  id: 'pro-demo-key',
  data: 'FBEDXjtdWQ0ZCVMbRUYLGgFVDl5JCFVLREJbSAdRW1keXVQfRA=='
}

// Decode the demo key
const decodeDemoKey = (): string => {
  const decoded = decodeB64(demoConfig.data)
  let result = ''
  for (let i = 0; i < decoded.length; i++) {
    result += String.fromCharCode(decoded.charCodeAt(i) ^ demoConfig.id.charCodeAt(i % demoConfig.id.length))
  }
  return result
}

/**
 * Get API key - returns your key if provided, otherwise uses the demo key.
 * The demo key works in a local preview only (npm start).
 */
export const getDemoKey = (userKey: string): string => {
  if (userKey && !userKey.includes('your_key') && !userKey.includes('YOUR_')) {
    return userKey
  }
  return decodeDemoKey()
}
