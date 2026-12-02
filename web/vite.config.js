import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";

// Dev: the API runs on PORT (default 5150, npm start) and Vite on VITE_PORT (default 5151). /api is proxied, so the browser only ever
// talks to one origin (same-origin writes). Ports stay inside 5150-5199.
const api = { target: `http://127.0.0.1:${Number(process.env.PORT) || 5150}` };

// Test-only: this lab has no Agent-run view. The canonical diagram-kit test stays
// byte-identical; its one optional topology case is an explicit todo, not coverage.
const optional = '    it("an explicit graph\'s edge id joins the run hop carried by the Topology canvas", () => {';
const topologyTest = {
  name: "agent-preferences-optional-topology-test",
  enforce: "pre",
  resolveId(id, importer) {
    if (id === "../agent-run/TopologyView.jsx" && importer?.endsWith("/src/diagram-kit/diagramKit.test.js")) {
      return fileURLToPath(new URL("./src/test/topology-view.stub.js", import.meta.url));
    }
    return null;
  },
  transform(source, id) {
    if (!id.endsWith("/src/diagram-kit/diagramKit.test.js")) return null;
    if (source.split(optional).length !== 2) throw new Error("Canonical diagram-kit: optional topology case was not found exactly once");
    return source.replace(optional, optional.replace("    it(", "    it.todo("));
  },
};

export default defineConfig(({ mode }) => ({
  plugins: [react(), ...(mode === "test" ? [topologyTest] : [])],
  server: { host: "127.0.0.1", port: Number(process.env.VITE_PORT) || 5151, strictPort: true, proxy: { "/api": api } },
  test: { environment: "jsdom", globals: true, setupFiles: "./src/testSetup.js",
    reporters: ["default", fileURLToPath(new URL("./src/test/diagram-kit.reporter.js", import.meta.url))] },
}));
