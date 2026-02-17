export type CC0AssetKind = 'audio' | 'image'
export type CC0AssetDomain = 'audio' | 'visual'

export type CC0AssetEntry = {
  key: string
  path: `/assets/cc0/${string}`
  kind: CC0AssetKind
  domain: CC0AssetDomain
}

export const cc0AssetRegistry: readonly CC0AssetEntry[] = []

export function listCC0AssetKeys(domain: CC0AssetDomain): string[] {
  return cc0AssetRegistry.filter((asset) => asset.domain === domain).map((asset) => asset.key)
}
