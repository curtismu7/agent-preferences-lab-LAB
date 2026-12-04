import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import App from "../App.jsx";

// The header's Shelf link (owner, 2026-12-03): TopMenu's shelf prop asks this lab's GET /api/shelf, which answers from SHELF_URL.
// The lab had a ShelfLink component but never rendered it, so the header had no way back to the Demo Shelf.
function withShelf(payload) {
  globalThis.fetch = vi.fn(async (url) => {
    if (url === "/api/shelf") return { ok: true, status: 200, json: async () => payload };
    return { ok: false, status: 404, json: async () => ({}) };
  });
}
const loaded = async () => {
  await waitFor(() => expect(document.querySelector(".shell-bar__nav")).not.toBeNull());
  return within(await screen.findByTestId("top-menu"));
};

beforeEach(() => { window.location.hash = ""; });
afterEach(() => { vi.restoreAllMocks(); });

describe("Shelf link in the header", () => {
  it("shows once in the bar and in the phone menu, opening the Demo Shelf from /api/shelf", async () => {
    withShelf({ shelfUrl: "https://shelf.example:8443/demo-shelf" });
    render(<App />);
    const bar = await loaded();
    const link = await screen.findByTestId("shelf-link");
    expect(link).toHaveAttribute("href", "https://shelf.example:8443/demo-shelf");
    expect(link).toHaveAttribute("target", "_blank");
    expect(bar.getAllByRole("link", { name: /Shelf/ })).toHaveLength(1);
    fireEvent.click(screen.getByTestId("menu-button"));
    expect(within(screen.getByTestId("menu-sheet")).getByRole("link", { name: "Shelf" })).toHaveAttribute("href", "https://shelf.example:8443/demo-shelf");
  });

  it("without a shelf URL there is no link, never a broken one", async () => {
    withShelf({ shelfUrl: null });
    render(<App />);
    await loaded();
    await vi.waitFor(() => expect(globalThis.fetch).toHaveBeenCalledWith("/api/shelf", expect.anything()));
    await new Promise((r) => setTimeout(r, 30));
    expect(screen.queryByTestId("shelf-link")).toBeNull();
  });
});
