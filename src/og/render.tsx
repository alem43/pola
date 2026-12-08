import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

const dir = join(process.cwd(), "src/og/fonts");
const fontsPromise = Promise.all([
  readFile(join(dir, "funnel-display-latin-800-normal.woff")),
  readFile(join(dir, "funnel-display-latin-ext-800-normal.woff")),
  readFile(join(dir, "funnel-sans-latin-500-normal.woff")),
  readFile(join(dir, "funnel-sans-latin-ext-500-normal.woff")),
]);

export const OG_SIZE = { width: 1200, height: 630 };

export const C = { night: "#0e0f13", raised: "#17191f", chalk: "#f3f1ec", mist: "#a3a5b0", dim: "#6f727e", violet: "#8c7bff", lime: "#bdf35c", coral: "#ff6b5c", sky: "#7cc7ff" };

export function MarkSvg({ size }: { size: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <path d="M11 2a9 9 0 0 0 0 18z" fill={C.violet} />
      <path d="M13 4a9 9 0 0 1 0 18z" fill={C.lime} />
    </svg>
  );
}

export async function renderOg(node: React.ReactElement) {
  const [d, dExt, s, sExt] = await fontsPromise;
  return new ImageResponse(node, {
    ...OG_SIZE,
    fonts: [
      { name: "Display", data: d, weight: 800, style: "normal" },
      { name: "Display", data: dExt, weight: 800, style: "normal" },
      { name: "Sans", data: s, weight: 500, style: "normal" },
      { name: "Sans", data: sExt, weight: 500, style: "normal" },
    ],
  });
}
