import type { WeeklyDigest } from "./insights";
import { formatEnergy, formatMl } from "./units";
import { formatDateShort } from "./date";

export interface ShareCardInput {
  name: string;
  digest: WeeklyDigest;
  unit: "kJ" | "kcal";
  streak: number;
  weightSpark?: number[];
  url?: string;
}

const W = 1080;
const H = 1350;

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function tile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  label: string,
  value: string,
  sub: string,
  accent: string,
) {
  ctx.save();
  ctx.shadowColor = "rgba(23,19,15,0.14)";
  ctx.shadowBlur = 44;
  ctx.shadowOffsetY = 18;
  rr(ctx, x, y, w, h, 44);
  ctx.fillStyle = "rgba(255,252,247,0.68)";
  ctx.fill();
  ctx.restore();

  rr(ctx, x, y, w, h, 44);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,0.85)";
  ctx.stroke();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = "rgba(23,19,15,0.08)";
  ctx.stroke();

  // Accent dot + label
  ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.arc(x + 46, y + 54, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,0.75)";
  ctx.stroke();

  ctx.fillStyle = "rgba(23,19,15,0.62)";
  ctx.font = "800 26px ui-sans-serif, system-ui, sans-serif";
  ctx.textBaseline = "middle";
  ctx.fillText(label.toUpperCase(), x + 72, y + 56);

  ctx.fillStyle = "#17130f";
  ctx.font = "800 72px ui-sans-serif, system-ui, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText(value, x + 40, y + 152);

  ctx.fillStyle = "rgba(23,19,15,0.58)";
  ctx.font = "600 25px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(sub, x + 42, y + h - 34);
}

/** Draw the shareable weekly card onto a canvas and return it. */
export function drawShareCard(input: ShareCardInput): HTMLCanvasElement {
  const { digest, unit, name, streak, weightSpark } = input;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return canvas;

  // Warm aurora background
  const bg = ctx.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, "#fff7ec");
  bg.addColorStop(0.55, "#ffe9d6");
  bg.addColorStop(1, "#ffd9c4");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  const blob = (cx: number, cy: number, r: number, color: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, color);
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);
  };
  blob(160, 140, 420, "rgba(255,90,54,0.34)");
  blob(940, 260, 440, "rgba(255,200,61,0.42)");
  blob(880, 1180, 520, "rgba(18,168,160,0.28)");
  blob(140, 1200, 380, "rgba(108,76,241,0.2)");

  // Logo tile
  ctx.save();
  ctx.shadowColor = "rgba(255,90,54,0.55)";
  ctx.shadowBlur = 28;
  ctx.shadowOffsetY = 10;
  rr(ctx, 72, 70, 84, 84, 24);
  const lg = ctx.createLinearGradient(72, 70, 156, 154);
  lg.addColorStop(0, "#ff8a6a");
  lg.addColorStop(1, "#ea4521");
  ctx.fillStyle = lg;
  ctx.fill();
  ctx.restore();
  rr(ctx, 72, 70, 84, 84, 24);
  ctx.lineWidth = 3;
  ctx.strokeStyle = "rgba(255,255,255,0.55)";
  ctx.stroke();
  ctx.fillStyle = "#fff6e9";
  ctx.font = "800 62px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("k", 114, 116);
  ctx.textAlign = "left";

  ctx.fillStyle = "#17130f";
  ctx.font = "800 58px ui-sans-serif, system-ui, sans-serif";
  ctx.textBaseline = "alphabetic";
  ctx.fillText("kiff.", 176, 132);

  ctx.textAlign = "right";
  ctx.fillStyle = "rgba(23,19,15,0.62)";
  ctx.font = "800 24px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("MY WEEK IN KIFF", W - 72, 124);
  ctx.textAlign = "left";

  // Headline
  ctx.fillStyle = "#17130f";
  ctx.font = "800 92px ui-sans-serif, system-ui, sans-serif";
  const headline = name.trim() ? `${name.trim()}'s week` : "This week's kiff";
  ctx.fillText(headline.slice(0, 22), 72, 290);
  ctx.fillStyle = "rgba(23,19,15,0.62)";
  ctx.font = "700 30px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(`${formatDateShort(digest.from)} — ${formatDateShort(digest.to)}`, 74, 344);

  // Streak pill
  if (streak > 1) {
    rr(ctx, W - 330, 304, 258, 58, 29);
    ctx.fillStyle = "#17130f";
    ctx.fill();
    ctx.fillStyle = "#ffc83d";
    ctx.font = "800 28px ui-sans-serif, system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${streak}-DAY STREAK`, W - 201, 335);
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
  }

  // 2×2 tiles
  const gap = 26;
  const tw = (W - 72 * 2 - gap) / 2;
  const th = 300;
  const y1 = 410;
  const y2 = y1 + th + gap;
  tile(
    ctx,
    72,
    y1,
    tw,
    th,
    "Days logged",
    `${digest.loggedDays}/7`,
    digest.loggedDays >= 5 ? "Properly consistent" : "Every log counts",
    "#ff5a36",
  );
  tile(
    ctx,
    72 + tw + gap,
    y1,
    tw,
    th,
    "Average energy",
    digest.avgEnergyKj > 0 ? formatEnergy(digest.avgEnergyKj, unit, { withUnit: false }) : "—",
    digest.avgEnergyKj > 0 ? `${unit} a day · protein ${digest.avgProteinG} g` : "No meals logged yet",
    "#ffc83d",
  );
  tile(
    ctx,
    72,
    y2,
    tw,
    th,
    "Water goal",
    `${digest.waterGoalDays}/7`,
    digest.avgWaterMl > 0 ? `Averaging ${formatMl(digest.avgWaterMl)} a day` : "Sip, sip, hooray",
    "#12a8a0",
  );
  const wDelta = digest.weightDeltaKg;
  const wValue = wDelta === null ? "—" : `${wDelta > 0 ? "+" : wDelta < 0 ? "−" : ""}${Math.abs(wDelta).toFixed(1)} kg`;
  const wLabel =
    digest.bpCount > 0 && digest.avgSys && digest.avgDia
      ? `BP avg ${digest.avgSys}/${digest.avgDia} · ${digest.bpCount} readings`
      : wDelta === null
        ? "Add two weigh-ins to see a trend"
        : "From the scale, gently";
  tile(ctx, 72 + tw + gap, y2, tw, th, "Weight trend", wValue, wLabel, "#6c4cf1");

  // Sparkline strip (if we have a weight series)
  const sparkY = y2 + th + 58;
  if (weightSpark && weightSpark.length >= 2) {
    const sx = 72;
    const sw = W - 144;
    const sh = 120;
    const min = Math.min(...weightSpark);
    const max = Math.max(...weightSpark);
    const span = max - min || 1;
    ctx.save();
    rr(ctx, sx, sparkY - 34, sw, sh + 74, 36);
    ctx.fillStyle = "rgba(255,252,247,0.62)";
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.stroke();
    ctx.restore();
    ctx.beginPath();
    weightSpark.forEach((v, i) => {
      const px = sx + 34 + (i / (weightSpark.length - 1)) * (sw - 68);
      const py = sparkY + 18 + (1 - (v - min) / span) * (sh - 36);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.lineWidth = 7;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#6c4cf1";
    ctx.stroke();
  } else {
    ctx.fillStyle = "rgba(23,19,15,0.66)";
    ctx.font = "700 32px ui-sans-serif, system-ui, sans-serif";
    ctx.fillText(
      digest.topFood
        ? `Most-logged food: ${digest.topFood.name} (${digest.topFood.count}×)`
        : "Log a meal to start your week in kiff.",
      76,
      sparkY + 26,
    );
  }

  // Footer
  ctx.fillStyle = "#17130f";
  ctx.font = "800 34px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText("Free forever. No ads. No kak.", 72, H - 86);
  ctx.fillStyle = "rgba(23,19,15,0.58)";
  ctx.font = "600 26px ui-sans-serif, system-ui, sans-serif";
  ctx.fillText(input.url ?? "kiff-xi.vercel.app", 74, H - 44);

  // Stamp
  ctx.save();
  ctx.translate(W - 170, H - 104);
  ctx.rotate(-0.12);
  rr(ctx, -112, -44, 224, 88, 28);
  ctx.fillStyle = "#ffc83d";
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = "#17130f";
  ctx.stroke();
  ctx.fillStyle = "#17130f";
  ctx.font = "800 30px ui-sans-serif, system-ui, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("LEKKER WEEK", 0, 2);
  ctx.restore();

  return canvas;
}

export function shareCardBlob(input: ShareCardInput): Promise<Blob | null> {
  return new Promise((resolve) => {
    const canvas = drawShareCard(input);
    canvas.toBlob((blob) => resolve(blob), "image/png");
  });
}

/** Share via the native sheet when available, otherwise download the PNG. */
export async function shareProgressCard(input: ShareCardInput): Promise<"shared" | "downloaded" | "cancelled"> {
  const blob = await shareCardBlob(input);
  if (!blob) return "cancelled";
  const filename = `kiff-progress-${input.digest.to}.png`;
  const file = new File([blob], filename, { type: "image/png" });
  const nav = typeof navigator !== "undefined" ? (navigator as Navigator & { canShare?: (d: ShareData) => boolean }) : null;
  if (nav?.share && nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({
        files: [file],
        title: "My week in Kiff",
        text: "My week in Kiff — free forever, no ads, no kak.",
      });
      return "shared";
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return "cancelled";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}
