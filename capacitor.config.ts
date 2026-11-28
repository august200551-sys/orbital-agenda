import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.anthropocene.orbitalagenda",
  appName: "人类世：轨道议程",
  webDir: "dist",
  backgroundColor: "#02060c",
  android: {
    allowMixedContent: false,
    webContentsDebuggingEnabled: false,
  },
  ios: {
    contentInset: "never",
    scrollEnabled: false,
    limitsNavigationsToAppBoundDomains: true,
  },
};

export default config;
