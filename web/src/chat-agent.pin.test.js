// The vendored chat agent (rule 31) must stay byte for byte what chat-agent.sha256 pins, and the pin
// names the AI-DEMO-Standalone commit it came from. To update: copy shared/chat-agent from
// AI-DEMO-Standalone main again, then re-pin. Never hand-edit a copy.
import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createHash } from "node:crypto";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "chat-agent");
const root = path.join(dir, "..", "..", "..");

describe("vendored chat-agent (rule 31)", () => {
  it("matches chat-agent.sha256, which names the AI-DEMO-Standalone commit", () => {
    const text = fs.readFileSync(path.join(dir, "chat-agent.sha256"), "utf8");
    expect(text.split("\n")[0]).toMatch(/^# sha256 of the files this lab copies unchanged from curtismu7\/AI-DEMO-Standalone shared\/chat-agent/);
    const pins = text.split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/\s+/));
    expect([...pins.map(([, f]) => path.basename(f))].sort()).toEqual(["ChatPanel.jsx", "chat-agent.css", "chat-agent.test.jsx", "chatAgent.js"]);
    for (const [h, f] of pins) expect(createHash("sha256").update(fs.readFileSync(path.join(dir, f))).digest("hex"), f).toBe(h);
    expect(fs.readdirSync(dir).sort()).toEqual(["ChatPanel.jsx", "chat-agent.css", "chat-agent.sha256", "chat-agent.test.jsx"]);
  });
  it("the canonical chatAgent.js is vendored server-side, where the Real loop would run", () => {
    const pins = fs.readFileSync(path.join(dir, "chat-agent.sha256"), "utf8").split("\n").filter((l) => l && !l.startsWith("#")).map((l) => l.split(/\s+/));
    const server = pins.find(([, f]) => f.includes("server"));
    expect(server).toBeTruthy();
    expect(createHash("sha256").update(fs.readFileSync(path.join(root, "server/src/chatAgent.js"))).digest("hex")).toBe(server[0]);
  });
});
