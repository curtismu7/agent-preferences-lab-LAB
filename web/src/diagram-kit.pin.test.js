// The vendored diagram kit (web/src/diagram-kit) must stay byte for byte what diagram-kit.sha256 pins, and the pin names the
// AI-DEMO-Standalone commit it came from. To update: copy shared/diagram-kit from AI-DEMO-Standalone main again, then re-pin.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "diagram-kit");

describe("vendored diagram-kit", () => {
  it("matches diagram-kit.sha256, which names the AI-DEMO-Standalone commit", () => {
    const text = fs.readFileSync(path.join(dir, "diagram-kit.sha256"), "utf8");
    expect(text.split("\n")[0]).toMatch(/^# vendored byte for byte from curtismu7\/AI-DEMO-Standalone shared\/diagram-kit at [0-9a-f]{7,40}/);
    const pins = text.split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/\s+/));
    expect(pins.map(([, f]) => f).sort()).toEqual(["DiagramKit.jsx", "DiagramKit.test.jsx", "diagram-kit.css", "diagramKit.js", "diagramKit.test.js"]);
    for (const [h, f] of pins) expect(createHash("sha256").update(fs.readFileSync(path.join(dir, f))).digest("hex"), f).toBe(h);
    expect(fs.readdirSync(dir).filter((f) => f !== "controls").sort()).toEqual(["DiagramKit.jsx", "DiagramKit.test.jsx", "diagram-kit.css", "diagram-kit.sha256", "diagramKit.js", "diagramKit.test.js"]);
  });
  it("keeps the separately pinned diagram controls byte for byte from the same canonical commit", () => {
    const text = fs.readFileSync(path.join(dir, "controls/controls.sha256"), "utf8");
    const pins = text.split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/\s+/));
    expect(pins.map(([h, f]) => [h, f].join(" "))).toEqual(["02ec7a13bed2a71442837bf1f28ce50e8786ad91b361ecf97f084c81b754d2dc stepper.js", "18dbb17d56a36170e16c517fd7b8d427002c497c2c5cca166ee0f57f9e665ba4 stepper.test.js", "1fe80b01fb88b439fcdf9db8fdfc98326d584f47acdd93ccfb0dd43f7df106d0 useRunStepper.js", "a8647882a127c42fd9cb7dd6f2a2c78f303e21f32442f1386c1a943ca5f6509d useRunStepper.test.jsx", "0db00608404805e1f3ce700f52e4ff368c45b64681234d9e86b8e0bb49e1256c StepperBar.jsx", "6ce1c41c1b0c5898a267be1364766b4813f34ace0863bfcee8b956e6a0fcf1c4 StepperBar.test.jsx", "09ea65fb4b03e68351eeedab057ad07d2c6e3327711f80a5c48977da1007b587 diagram-controls.css"]);
    for (const [h, f] of pins) expect(createHash("sha256").update(fs.readFileSync(path.join(dir, "controls", f))).digest("hex"), f).toBe(h);
    expect(fs.readdirSync(path.join(dir, "controls")).sort()).toEqual(["README.md", "StepperBar.jsx", "StepperBar.test.jsx", "controls.sha256", "diagram-controls.css", "stepper.js", "stepper.test.js", "useRunStepper.js", "useRunStepper.test.jsx"]);
  });
});
