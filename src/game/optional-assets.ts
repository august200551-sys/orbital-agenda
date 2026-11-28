export interface OptionalAssetAvailability {
  tsmcModel: boolean;
  lunarTopography: boolean;
  change1Map: boolean;
  change2Map: boolean;
  gld100FullDataset: boolean;
  tsmcPhotos: boolean;
}

declare const __OPTIONAL_ASSETS__: OptionalAssetAvailability;

/** Computed by Vite from files actually present in the local public/ directory. */
export const OPTIONAL_ASSETS = __OPTIONAL_ASSETS__;
