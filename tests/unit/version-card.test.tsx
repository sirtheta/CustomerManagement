import { describe, it, expect, vi, afterEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

const update = { currentVersion: "1.13.0", latestVersion: "1.13.0", hasUpdate: false };
vi.mock("@/lib/check-update", () => ({ checkForUpdate: async () => update }));

const { default: VersionCard } = await import("@/app/(app)/settings/VersionCard");
const render = async () => renderToStaticMarkup(await VersionCard());

afterEach(() => {
  vi.unstubAllEnvs();
  update.hasUpdate = false;
});

describe("VersionCard", () => {
  it("shows a release as before when the image carries no build label", async () => {
    vi.stubEnv("APP_BUILD", "");
    const html = await render();
    expect(html).toContain("v1.13.0<");
    expect(html).toContain("Aktuell");
    expect(html).not.toContain("Testversion");
  });

  it("names branch and commit of a test image instead of calling it current", async () => {
    vi.stubEnv("APP_BUILD", "develop 145075f");
    const html = await render();
    expect(html).toContain("v1.13.0 · develop 145075f");
    expect(html).toContain("Testversion");
    expect(html).not.toContain("Aktuell");
  });

  it("still points a test image to a newer release", async () => {
    vi.stubEnv("APP_BUILD", "develop 145075f");
    update.hasUpdate = true;
    const html = await render();
    expect(html).toContain("Testversion");
    expect(html).toContain("Update verfügbar");
  });
});
