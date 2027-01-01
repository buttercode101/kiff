"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Droplets, Fish, Gamepad2, RotateCcw } from "lucide-react";
import { Modal } from "./ui";

/* ------------------------------- Ring Toss -------------------------------- */

const RW = 400;
const RH = 480;
const GRAVITY = 0.24;

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

interface RingState {
  hoopX: number;
  hoopDir: number;
  hoopSpeed: number;
  ballX: number;
  ballY: number;
  vx: number;
  vy: number;
  active: boolean;
  scored: boolean;
  score: number;
  shots: number;
  cool: number;
  t: number;
  flash: number;
  particles: Particle[];
  message: string;
  messageLife: number;
}

const BALL_START = { x: RW / 2, y: RH - 44 };

function drawRingToss(ctx: CanvasRenderingContext2D, s: RingState, time: number, water = false) {
  // backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, RH);
  bg.addColorStop(0, water ? "#06324f" : "#221a52");
  bg.addColorStop(0.55, water ? "#0b7f79" : "#3a2a8c");
  bg.addColorStop(1, "#17130f");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, RW, RH);

  // stars
  for (let i = 0; i < 22; i++) {
    const x = (i * 97 + 31) % RW;
    const y = (i * 53 + 17) % 260;
    const tw = 0.5 + 0.5 * Math.sin(time / 600 + i);
    ctx.fillStyle = `rgba(255,246,233,${0.25 + tw * 0.5})`;
    ctx.beginPath();
    ctx.arc(x, y, 1 + (i % 3) * 0.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // ground / table
  ctx.fillStyle = water ? "#0b5d68" : "#0f7f79";
  ctx.beginPath();
  ctx.ellipse(RW / 2, RH + 20, RW * 0.75, 74, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#17130f";
  ctx.lineWidth = 4;
  ctx.stroke();

  const hoopY = 92 + Math.sin(time / 520) * 8;

  // hoop
  ctx.save();
  ctx.strokeStyle = "#17130f";
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.ellipse(s.hoopX, hoopY, 44, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = s.flash > 0 ? "#fff6e9" : "#ff5a36";
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.ellipse(s.hoopX, hoopY, 44, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = "#ffc83d";
  ctx.lineWidth = 3;
  ctx.setLineDash([8, 10]);
  ctx.beginPath();
  ctx.ellipse(s.hoopX, hoopY, 44, 12, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // particles
  for (const p of s.particles) {
    ctx.globalAlpha = Math.max(0, p.life / 40);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = "#17130f";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.rect(p.x - 4, p.y - 4, 8, 8);
    ctx.fill();
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // ball
  if (s.ballY < RH + 30) {
    ctx.save();
    // shadow on ground
    const shadowScale = Math.max(0.3, 1 - (RH - 44 - s.ballY) / 520);
    ctx.fillStyle = "rgba(0,0,0,0.28)";
    ctx.beginPath();
    ctx.ellipse(BALL_START.x, BALL_START.y + 16, 24 * shadowScale, 7 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#ffc83d";
    ctx.strokeStyle = "#17130f";
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(s.ballX, s.ballY, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // ball stripe
    ctx.strokeStyle = "#ff5a36";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(s.ballX, s.ballY, 9, 0.4, 2.4);
    ctx.stroke();
    ctx.restore();
  }

  // HUD
  ctx.fillStyle = "#fff6e9";
  ctx.font = "800 22px system-ui, sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(`${s.score}`, 20, 38);
  ctx.font = "700 12px system-ui, sans-serif";
  ctx.fillStyle = "rgba(255,246,233,0.75)";
  ctx.fillText(`SWISHES / ${s.shots} TOSSES`, 20, 55);

  if (s.messageLife > 0) {
    ctx.save();
    ctx.globalAlpha = Math.min(1, s.messageLife / 15);
    ctx.fillStyle = "#ffc83d";
    ctx.strokeStyle = "#17130f";
    ctx.lineWidth = 8;
    ctx.font = "800 34px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.strokeText(s.message, RW / 2, 190);
    ctx.fillText(s.message, RW / 2, 190);
    ctx.restore();
  }

  if (!s.active && s.cool <= 0) {
    ctx.fillStyle = "rgba(255,246,233,0.82)";
    ctx.font = "700 13px system-ui, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Tap where you reckon the hoop will be", RW / 2, RH - 14);
  }
}

function RingToss({ water = false }: { water?: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const stateRef = useRef<RingState>({
    hoopX: 120,
    hoopDir: 1,
    hoopSpeed: 1.9,
    ballX: BALL_START.x,
    ballY: BALL_START.y,
    vx: 0,
    vy: 0,
    active: false,
    scored: false,
    score: 0,
    shots: 0,
    cool: 0,
    t: 0,
    flash: 0,
    particles: [],
    message: "",
    messageLife: 0,
  });
  const [score, setScore] = useState(0);
  const [shots, setShots] = useState(0);

  const spawnBurst = (s: RingState, x: number, y: number) => {
    const colors = ["#ff5a36", "#ffc83d", "#12a8a0", "#ff7bac", "#fff6e9"];
    for (let i = 0; i < 22; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 2 + Math.random() * 5;
      s.particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 2, life: 30 + Math.random() * 14, color: colors[i % colors.length] });
    }
  };

  const shoot = useCallback((tx: number, ty: number) => {
    const s = stateRef.current;
    if (s.active || s.cool > 0) return;
    const clampedY = Math.max(40, Math.min(ty, RH - 110));
    const T = 46;
    s.ballX = BALL_START.x;
    s.ballY = BALL_START.y;
    s.vx = (tx - BALL_START.x) / T;
    s.vy = (clampedY - BALL_START.y - 0.5 * GRAVITY * T * T) / T;
    s.active = true;
    s.scored = false;
    s.shots += 1;
    setShots(s.shots);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    const s = stateRef.current;

    const loop = (time: number) => {
      s.t += 1;
      // hoop
      s.hoopX += s.hoopDir * s.hoopSpeed;
      if (s.hoopX > RW - 56) {
        s.hoopX = RW - 56;
        s.hoopDir = -1;
      }
      if (s.hoopX < 56) {
        s.hoopX = 56;
        s.hoopDir = 1;
      }
      const hoopY = 92 + Math.sin(time / 520) * 8;

      if (s.flash > 0) s.flash -= 1;
      if (s.messageLife > 0) s.messageLife -= 1;

      if (s.active) {
        const prevY = s.ballY;
        s.ballX += s.vx;
        s.ballY += s.vy;
        s.vy += GRAVITY;
        if (!s.scored && s.vy > 0 && prevY < hoopY && s.ballY >= hoopY && Math.abs(s.ballX - s.hoopX) < 32) {
          s.scored = true;
          s.score += 1;
          s.flash = 14;
          s.message = s.score % 5 === 0 ? "GOING A BIT CRAZY!" : "SWISH!";
          s.messageLife = 55;
          spawnBurst(s, s.ballX, hoopY);
          s.active = false;
          s.cool = 34;
          s.hoopSpeed = Math.min(4.6, 1.9 + s.score * 0.18);
          setScore(s.score);
        } else if (s.ballY > RH + 50 || s.ballX < -40 || s.ballX > RW + 40) {
          s.active = false;
          s.cool = 10;
          if (s.score === 0 && s.shots >= 3 && s.messageLife <= 0) {
            s.message = "Almost!";
            s.messageLife = 35;
          }
        }
      } else if (s.cool > 0) {
        s.cool -= 1;
        if (s.cool === 0) {
          s.ballX = BALL_START.x;
          s.ballY = BALL_START.y;
          s.vx = 0;
          s.vy = 0;
        }
      } else if (!s.active && (s.ballX !== BALL_START.x || s.ballY !== BALL_START.y)) {
        s.ballX = BALL_START.x;
        s.ballY = BALL_START.y;
      }

      s.particles = s.particles.filter((p) => {
        p.life -= 1;
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.18;
        return p.life > 0;
      });

      drawRingToss(ctx, s, time, water);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [water]);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * RW;
    const y = ((e.clientY - rect.top) / rect.height) * RH;
    if (y > RH - 80) return;
    shoot(x, y);
  };

  const autoToss = () => {
    const s = stateRef.current;
    // Lead the hoop a little by its current velocity, like a human would.
    const lead = s.hoopDir * s.hoopSpeed * 20;
    const predicted = Math.max(56, Math.min(RW - 56, s.hoopX + lead));
    shoot(predicted, 92);
  };

  return (
    <div>
      <p className="muted mb-2 text-sm font-medium">
        {water
          ? "Water Hoops: unlocked by hitting your water goal. Same hoop, wetter background. Tap the sky where the hoop is heading — the ball does the rest."
          : "The energy ring has a secret second job. Tap the sky where the hoop is heading — the ball does the rest."}
      </p>
      <canvas
        ref={canvasRef}
        width={RW}
        height={RH}
        onPointerDown={onPointerDown}
        className="mx-auto block h-auto w-full max-w-[400px] cursor-crosshair touch-none rounded-2xl border border-line shadow-[0_10px_22px_-10px_var(--shadow-soft)]"
        aria-label="Ring toss game: tap to throw a ball through a moving hoop"
        data-testid="ring-toss-canvas"
      />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-bold" aria-live="polite">
          {score} swish{score === 1 ? "" : "es"} from {shots} toss{shots === 1 ? "" : "es"}
          {score >= 3 ? " — the hoop is getting cheeky." : ""}
        </p>
        <button type="button" className="btn btn-yellow btn-sm" onClick={autoToss}>
          <RotateCcw size={15} /> Toss for me
        </button>
      </div>
    </div>
  );
}

/* ------------------------------- Little Fishy ------------------------------ */

const FW = 400;
const FH = 320;

interface Bubble {
  x: number;
  y: number;
  r: number;
  vy: number;
  wob: number;
}

function LiftyFishy() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fishRef = useRef({ x: FW / 2, y: FH / 2, tx: FW / 2, ty: FH / 2, vx: 0, vy: 0, face: 1 });
  const bubblesRef = useRef<Bubble[]>([]);
  const [taps, setTaps] = useState(0);
  const feedRef = useRef(0);
  const feedTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let time = 0;

    const loop = () => {
      time += 1;
      if (feedRef.current > 0) feedRef.current -= 1;
      const f = fishRef.current;
      // gentle idle wandering around target
      const wobbleX = Math.sin(time / 70) * 14;
      const wobbleY = Math.cos(time / 55) * 8;
      const gx = f.tx + wobbleX;
      const gy = f.ty + wobbleY;
      f.vx = (f.vx + (gx - f.x) * 0.035) * 0.9;
      f.vy = (f.vy + (gy - f.y) * 0.035) * 0.9;
      f.x += f.vx;
      f.y += f.vy;
      if (Math.abs(f.vx) > 0.15) f.face = f.vx > 0 ? 1 : -1;

      // bubbles
      bubblesRef.current = bubblesRef.current.filter((b) => {
        b.y -= b.vy;
        b.x += Math.sin(time / 14 + b.wob) * 0.5;
        return b.y > -20;
      });

      // background
      const bg = ctx.createLinearGradient(0, 0, 0, FH);
      bg.addColorStop(0, "#7cc8ff");
      bg.addColorStop(0.6, "#12a8a0");
      bg.addColorStop(1, "#0b5d68");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, FW, FH);

      // light rays
      ctx.save();
      ctx.globalAlpha = 0.12;
      ctx.fillStyle = "#fff6e9";
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(70 + i * 110, 0);
        ctx.lineTo(120 + i * 110, 0);
        ctx.lineTo(40 + i * 120 + Math.sin(time / 120 + i) * 20, FH);
        ctx.lineTo(-30 + i * 120, FH);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // sand + seaweed
      ctx.fillStyle = "#ffc83d";
      ctx.strokeStyle = "#17130f";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(FW / 2, FH + 46, FW * 0.75, 78, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      for (let i = 0; i < 4; i++) {
        const sx = 34 + i * 108;
        ctx.strokeStyle = i % 2 ? "#2ba45f" : "#17130f";
        ctx.lineWidth = 7;
        ctx.lineCap = "round";
        ctx.beginPath();
        ctx.moveTo(sx, FH - 6);
        const sway = Math.sin(time / 38 + i) * 16;
        ctx.quadraticCurveTo(sx + sway, FH - 44, sx + sway * 0.5, FH - 78 - (i % 2) * 14);
        ctx.stroke();
      }

      // bubbles
      for (const b of bubblesRef.current) {
        ctx.strokeStyle = "rgba(255,246,233,0.9)";
        ctx.lineWidth = 2;
        ctx.fillStyle = "rgba(255,246,233,0.18)";
        ctx.beginPath();
        ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }

      // fish
      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.scale(f.face, 1);
      const tailWag = Math.sin(time / 7) * 0.35;
      // tail
      ctx.save();
      ctx.translate(-38, 0);
      ctx.rotate(tailWag);
      ctx.fillStyle = "#ff5a36";
      ctx.strokeStyle = "#17130f";
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-28, -20);
      ctx.quadraticCurveTo(-18, 0, -28, 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      // top fin
      ctx.fillStyle = "#ff7bac";
      ctx.beginPath();
      ctx.moveTo(-12, -22);
      ctx.quadraticCurveTo(2, -44, 18, -20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      // body
      ctx.fillStyle = "#ffc83d";
      ctx.beginPath();
      ctx.ellipse(0, 0, 44, 28, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // belly
      ctx.fillStyle = "#fff6e9";
      ctx.beginPath();
      ctx.ellipse(8, 10, 26, 12, 0, 0, Math.PI);
      ctx.fill();
      // side fin
      ctx.fillStyle = "#ff5a36";
      ctx.beginPath();
      ctx.ellipse(4, 8, 12, 7, 0.5 + Math.sin(time / 8) * 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      // eye
      ctx.fillStyle = "#fff6e9";
      ctx.beginPath();
      ctx.arc(24, -7, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = "#17130f";
      ctx.beginPath();
      ctx.arc(27, -7, 4.2, 0, Math.PI * 2);
      ctx.fill();
      // smile
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(34, 5, 8, 0.2, 1.3);
      ctx.stroke();
      ctx.restore();

      // "nom nom nom" when fed
      if (feedRef.current > 0) {
        const tick = 60 - feedRef.current;
        ctx.save();
        ctx.globalAlpha = Math.min(1, feedRef.current / 25);
        ctx.fillStyle = "#ffc83d";
        ctx.strokeStyle = "#17130f";
        ctx.lineWidth = 2.5;
        ctx.font = "800 20px system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.strokeText("nom nom nom", f.x, f.y - 48 - tick * 0.5);
        ctx.fillText("nom nom nom", f.x, f.y - 48 - tick * 0.5);
        ctx.restore();
      }

      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, []);

  useEffect(() => {
    return () => {
      if (feedTimerRef.current) clearTimeout(feedTimerRef.current);
    };
  }, []);

  const onPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = Math.max(50, Math.min(FW - 50, ((e.clientX - rect.left) / rect.width) * FW));
    const y = Math.max(60, Math.min(FH - 80, ((e.clientY - rect.top) / rect.height) * FH));
    const f = fishRef.current;
    f.tx = x;
    f.ty = y;
    for (let i = 0; i < 4; i++) {
      bubblesRef.current.push({ x: f.x + (Math.random() - 0.5) * 30, y: f.y, r: 4 + Math.random() * 6, vy: 0.8 + Math.random() * 1.2, wob: Math.random() * 10 });
    }
    setTaps((t) => t + 1);
    feedRef.current = 60;
    if (feedTimerRef.current) clearTimeout(feedTimerRef.current);
    feedTimerRef.current = setTimeout(() => {
      feedRef.current = 0;
    }, 1300);
  };

  return (
    <div>
      <p className="muted mb-2 text-sm font-medium">
        Seven days of hitting your water goal hatched a fish. Tap the water — Fishy will follow your finger and blow bubbles.
      </p>
      <canvas
        ref={canvasRef}
        width={FW}
        height={FH}
        onPointerDown={onPointerDown}
        className="mx-auto block h-auto w-full max-w-[400px] cursor-pointer touch-none rounded-2xl border border-line shadow-[0_10px_22px_-10px_var(--shadow-soft)]"
        aria-label="Little Fishy: tap to guide the fish"
        data-testid="fishy-canvas"
      />
      <p className="mt-3 text-sm font-bold" aria-live="polite">
        {taps === 0 ? "Fishy is waiting for a tap." : `Fishy has blown ${taps * 4} bubbles and is living its best life.`}
      </p>
    </div>
  );
}

/* -------------------------------- Launcher -------------------------------- */

export type GameKey = "ringtoss" | "fishy" | null;

export default function GameModal({
  game,
  onClose,
  water = false,
}: {
  game: GameKey;
  onClose: () => void;
  water?: boolean;
}) {
  const title =
    game === "ringtoss" ? (
      <span className="flex items-center gap-2">
        {water ? <Droplets size={20} /> : <Gamepad2 size={20} />} {water ? "Water Hoops" : "Ring Toss"}
      </span>
    ) : (
      <span className="flex items-center gap-2">
        <Fish size={20} /> Little Fishy
      </span>
    );
  return (
    <Modal open={game !== null} onClose={onClose} title={title} size="md">
      {game === "ringtoss" ? <RingToss water={water} /> : null}
      {game === "fishy" ? <LiftyFishy /> : null}
    </Modal>
  );
}
