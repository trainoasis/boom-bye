import { encode } from "uqr";

// Scanners need a light border of at least 4 modules around the code.
const QUIET_ZONE = 4;
const PIXELS_PER_MODULE = 8;

// Always dark on light: many phone cameras can't read a code with the colours swapped, so
// this ignores the theme.
export const drawQrCode = (canvas: HTMLCanvasElement, text: string) => {
  const { data, size } = encode(text, { ecc: "M", border: QUIET_ZONE });
  canvas.width = canvas.height = size * PIXELS_PER_MODULE;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = "#000";
  data.forEach((row, y) =>
    row.forEach((dark, x) => {
      if (dark) ctx.fillRect(x * PIXELS_PER_MODULE, y * PIXELS_PER_MODULE, PIXELS_PER_MODULE, PIXELS_PER_MODULE);
    }),
  );
};
