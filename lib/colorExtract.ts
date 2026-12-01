import type { DynamicPalette } from "./types";

const DEFAULT_PALETTE: DynamicPalette = {
  dominant: "#1e1b4b",
  vibrant: "#38bdf8",
  muted: "#0f172a",
};

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
  );
}

export function extractPaletteFromImage(imageUrl: string): Promise<DynamicPalette> {
  if (!imageUrl || typeof window === "undefined") {
    return Promise.resolve(DEFAULT_PALETTE);
  }

  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = `/api/artwork?url=${encodeURIComponent(imageUrl)}`;

    img.onload = () => {
      try {
        const size = 24;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(DEFAULT_PALETTE);

        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let rSum = 0;
        let gSum = 0;
        let bSum = 0;
        let count = 0;

        let bestVibrant = { score: -1, r: 56, g: 189, b: 248 };

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 128) continue;

          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const lum = (max + min) / 2;

          if (lum > 20 && lum < 235) {
            rSum += r;
            gSum += g;
            bSum += b;
            count++;
          }

          const sat = max === 0 ? 0 : (max - min) / max;
          const vibranceScore = sat * (1 - Math.abs(lum - 135) / 135);
          if (vibranceScore > bestVibrant.score && max > 45) {
            bestVibrant = { score: vibranceScore, r, g, b };
          }
        }

        if (count === 0) return resolve(DEFAULT_PALETTE);

        const avgR = rSum / count;
        const avgG = gSum / count;
        const avgB = bSum / count;

        resolve({
          dominant: rgbToHex(avgR * 0.65, avgG * 0.65, avgB * 0.65),
          vibrant: rgbToHex(bestVibrant.r, bestVibrant.g, bestVibrant.b),
          muted: rgbToHex(avgR * 0.3, avgG * 0.3, avgB * 0.3),
        });
      } catch {
        resolve(DEFAULT_PALETTE);
      }
    };

    img.onerror = () => resolve(DEFAULT_PALETTE);
  });
}
