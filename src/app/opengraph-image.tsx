import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px",
          background: "linear-gradient(135deg, #080C1D 0%, #191339 55%, #2B0D23 100%)",
          color: "#FFFFFF",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "18px" }}>
          <div
            style={{
              width: "64px",
              height: "64px",
              borderRadius: "18px",
              background: "linear-gradient(135deg, #F5C451, #E11D48)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "28px",
              fontWeight: 900,
              color: "#080C1D",
            }}
          >
            IS
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: "30px", fontWeight: 900, letterSpacing: "-0.02em" }}>
              IZISONG
            </span>
            <span style={{ fontSize: "16px", color: "#F5C451", fontWeight: 700 }}>
              CHANSONS MAGIQUES PERSONNALISEES PAR IA
            </span>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "18px", maxWidth: "960px" }}>
          <div style={{ fontSize: "58px", fontWeight: 900, lineHeight: 1.08 }}>
            Offrez une vraie chanson avec son prenom pour Noel.
          </div>
          <div style={{ fontSize: "26px", color: "#CBD5E1", lineHeight: 1.35 }}>
            Tapez son prenom, son age et 2 souvenirs : paroles gratuites en 3 sec, vraie chanson studio prete a partager sur WhatsApp.
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(255,255,255,0.16)",
            paddingTop: "24px",
            fontSize: "22px",
            fontWeight: 700,
          }}
        >
          <span style={{ color: "#F5C451" }}>Des 3 000 FCFA (4,99 EUR) · Wave, OM &amp; Carte</span>
          <span style={{ color: "#FFFFFF" }}>www.izisong.app</span>
        </div>
      </div>
    ),
    { ...size }
  );
}
