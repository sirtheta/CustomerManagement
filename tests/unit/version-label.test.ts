import { describe, it, expect, vi, afterEach } from "vitest";
import { versionLabel } from "@/lib/version-label";

afterEach(() => vi.unstubAllEnvs());

describe("versionLabel", () => {
  it.each([undefined, "", " "])("shows only the version in a release (APP_BUILD %j)", (build) => {
    vi.stubEnv("APP_BUILD", build);
    expect(versionLabel("1.13.0")).toBe("v1.13.0");
  });

  it("names branch and commit of a test image", () => {
    vi.stubEnv("APP_BUILD", "develop 145075f");
    expect(versionLabel("1.13.0")).toBe("v1.13.0 · develop 145075f");
  });
});
