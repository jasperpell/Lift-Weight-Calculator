/**
 * Builds adaptive-icon.png for Android: red calculator only (no gradient card),
 * sized for the adaptive-icon safe zone (~66% of the foreground layer).
 */
import path from "node:path";
import sharp from "sharp";

const projectRoot = path.resolve(import.meta.dirname, "..");
const size = 1024;
// splash-icon is ~85% fill at 100%; ~76% canvas keeps the device in the safe zone.
const scale = 0.6;
const inner = Math.round(size * scale);

await sharp(path.join(projectRoot, "assets/images/splash-icon.png"))
  .resize(inner, inner, { fit: "contain", background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .extend({
    top: Math.floor((size - inner) / 2),
    bottom: Math.ceil((size - inner) / 2),
    left: Math.floor((size - inner) / 2),
    right: Math.ceil((size - inner) / 2),
    background: { r: 0, g: 0, b: 0, alpha: 0 },
  })
  .png()
  .toFile(path.join(projectRoot, "assets/images/adaptive-icon.png"));

console.log(`Wrote adaptive-icon.png (${inner}px artwork on ${size}px canvas)`);
