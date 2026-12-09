import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "com.ne0gl1tch20.arcadepocket",
  appName: "Arcade Pocket",
  webDir: "dist",
  bundledWebRuntime: false,
  plugins: { SplashScreen: { launchShowDuration: 0 } }
};
export default config;