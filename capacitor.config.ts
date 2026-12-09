import type { CapacitorConfig } from "@capacitor/cli";
const config: CapacitorConfig = {
  appId: "com.ne0gl1tch20.arcadepocket",
  appName: "Offline Games",
  webDir: "dist",
  bundledWebRuntime: false,
  plugins: { SplashScreen: { launchShowDuration: 0 } }
};
export default config;