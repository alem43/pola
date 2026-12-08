import { C, MarkSvg, OG_SIZE, renderOg } from "@/og/render";

export const alt = "Pola: split it, settle it, pola-pola";
export const size = OG_SIZE;
export const contentType = "image/png";

export default async function Image() {
  return renderOg(
    <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: C.night, padding: "64px 72px", fontFamily: "Display" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
        <MarkSvg size={52} />
        <span style={{ fontSize: 46, color: C.chalk, letterSpacing: -1.5 }}>Pola</span>
      </div>
      <div style={{ display: "flex", flexDirection: "column", fontSize: 116, lineHeight: 0.95, letterSpacing: -5, color: C.chalk }}>
        <span>Split it. Settle it.</span>
        <span style={{ color: C.lime }}>Pola-pola.</span>
      </div>
      <div style={{ display: "flex", gap: 14, fontFamily: "Sans", fontSize: 26 }}>
        {[["One link", C.violet], ["No app", C.lime], ["No accounts", C.coral], ["No daily limits", C.sky]].map(([t, bg]) => (
          <span key={t} style={{ background: bg, color: C.night, padding: "10px 22px", borderRadius: 999 }}>{t}</span>
        ))}
      </div>
    </div>,
  );
}
