/** Set in the Dockerfile for images of the develop branch ("develop 145075f"), empty in releases. */
export function buildLabel(): string {
  return process.env.APP_BUILD?.trim() ?? "";
}

/** "v1.13.0", in a test image "v1.13.0 · develop 145075f". */
export function versionLabel(version: string): string {
  const build = buildLabel();
  return build ? `v${version} · ${build}` : `v${version}`;
}
