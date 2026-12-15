import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import site from "@/lib/site.json";
import { L_PATH, TICKET_PATH } from "@/components/logo";

// The link preview on X, Discord and Telegram, and the gallery thumbnail: the hero's world
// (carbon ground, paper type, the mark) and the one state change the product is about.
export const alt = `${site.name}: ${site.thesis}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const CARBON = "#1f33c7";
const PAPER = "#f4f0e6";
const AMBER = "#f3c84b";
const ON_AMBER = "#3f2e00";

const anybody = readFile(join(process.cwd(), "assets/Anybody.ttf"));
const figtree = readFile(join(process.cwd(), "assets/Figtree.ttf"));

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          background: CARBON,
          color: PAPER,
          fontFamily: "Figtree",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <svg width="52" height="52" viewBox="4 4 56 56">
            <path d={TICKET_PATH} fill={PAPER} />
            <path d={L_PATH} fill={CARBON} />
          </svg>
          <div style={{ fontFamily: "Anybody", fontSize: 40, letterSpacing: 2 }}>LODGEMENT</div>
        </div>
        <div style={{ display: "flex", fontFamily: "Anybody", fontSize: 72, lineHeight: 1 }}>
          {site.thesis}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 18, fontSize: 26, fontWeight: 500 }}>
          <div
            style={{
              display: "flex",
              background: AMBER,
              color: ON_AMBER,
              padding: "6px 12px",
              letterSpacing: 2,
              textDecoration: "line-through",
            }}
          >
            AWAITING PAYMENT
          </div>
          <div style={{ display: "flex" }}>→</div>
          <div style={{ display: "flex", letterSpacing: 2 }}>LODGED</div>
          <div style={{ display: "flex", marginLeft: "auto" }}>Stellar testnet · lodgement.vercel.app</div>
        </div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: "Anybody", data: await anybody, weight: 900, style: "normal" },
        { name: "Figtree", data: await figtree, weight: 500, style: "normal" },
      ],
    },
  );
}
