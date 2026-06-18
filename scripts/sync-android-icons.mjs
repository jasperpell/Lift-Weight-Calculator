/**
 * Regenerates android/app/src/main/res/mipmap-* launcher icons from app.json.
 * expo run:android does not do this automatically when the android/ folder exists.
 */
import path from "node:path";
import { execFileSync } from "node:child_process";
import { getConfig } from "@expo/config";
import { setIconAsync } from "@expo/prebuild-config/build/plugins/icons/withAndroidIcons.js";

const projectRoot = path.resolve(import.meta.dirname, "..");

execFileSync(process.execPath, [path.join(projectRoot, "scripts/generate-adaptive-icon.mjs")], {
  stdio: "inherit",
});

const { exp } = getConfig(projectRoot);

const adaptive = exp.android?.adaptiveIcon;
const icon = adaptive?.foregroundImage ?? exp.android?.icon ?? exp.icon;

if (!icon) {
  console.error("No icon configured in app.json");
  process.exit(1);
}

await setIconAsync(projectRoot, {
  icon,
  backgroundColor: adaptive?.backgroundColor ?? null,
  backgroundImage: adaptive?.backgroundImage ?? null,
  monochromeImage: adaptive?.monochromeImage ?? null,
  isAdaptive: Boolean(adaptive),
});

console.log("Synced Android launcher icons from app.json");
