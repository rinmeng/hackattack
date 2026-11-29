// Scenes for the vertical "Mom radar" cut. Times are seconds into each scene; the voice
// starts at 0.3 s (see MomRadar.tsx), so key moments line up with its words.
import { Easing, Interactive, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { Caption, PhoneMock } from "../components/Call";
import { Backdrop, Glitch, Shockwave } from "../components/Fx";
import { Logo } from "../components/Logo";
import { PopText } from "../components/PopText";
import { SonarRings } from "../components/SonarRings";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

// "You're one kill away from winning the match... and Mom is coming up the stairs." (3.2 s)
const MatchInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      <Backdrop glow="rgba(34,211,238,0.12)" />
      {/* The screen flashes red when Mom shows up. */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          backgroundColor: "#ef4444",
          opacity: interpolate(frame, [3.2 * fps, 3.3 * fps, 4 * fps], [0, 0.35, 0.08], clamp),
        }}
      />
      <Interactive.Div
        name="Match label"
        style={{ fontFamily: "Geist Mono", fontWeight: 500, fontSize: 36, color: "#22d3ee", letterSpacing: "0.2em", marginBottom: 80 }}
      >
        RANKED · FINAL ROUND
      </Interactive.Div>
      <Interactive.Svg
        name="Crosshair"
        width={380}
        height={380}
        viewBox="0 0 100 100"
        style={{
          marginBottom: 90,
          rotate: interpolate(frame, [0, 6 * fps], ["0deg", "90deg"], clamp),
          scale: interpolate(frame, [0, 0.4 * fps], [2, 1], { ...clamp, easing: Easing.bezier(0.7, 0, 0.84, 0) }),
        }}
      >
        <circle cx="50" cy="50" r="30" fill="none" stroke="#fafafa" strokeWidth="2" />
        <path d="M50 4v22M50 74v22M4 50h22M74 50h22" stroke="#fafafa" strokeWidth="2.5" strokeLinecap="round" />
        <circle cx="50" cy="50" r="2.5" fill="#ef4444" />
      </Interactive.Svg>
      <Interactive.Div
        name="Headline"
        style={{ fontFamily: "Merriweather", fontWeight: 900, fontSize: 104, color: "#fafafa", textAlign: "center", lineHeight: 1.1, padding: "0 80px" }}
      >
        <PopText text="One kill from the win." start={0.35} stagger={0.08} />
      </Interactive.Div>
      <Glitch at={3.2} duration={0.5}>
        <Interactive.Div
          name="Mom warning"
          style={{
            marginTop: 80,
            fontFamily: "Geist Mono",
            fontWeight: 500,
            fontSize: 52,
            color: "#09090b",
            backgroundColor: "#ef4444",
            padding: "22px 44px",
            borderRadius: 20,
            opacity: interpolate(frame, [3.2 * fps, 3.25 * fps], [0, 1], clamp),
            scale: interpolate(frame, [3.2 * fps, 3.5 * fps], [2.2, 1], { ...clamp, easing: Easing.bezier(0.34, 1.56, 0.64, 1) }),
            rotate: interpolate(frame, [3.2 * fps, 3.5 * fps], ["8deg", "-2deg"], clamp),
          }}
        >
          ⚠ MOM ON THE STAIRS
        </Interactive.Div>
      </Glitch>
    </>
  );
};
export const Match = Interactive.create({ Component: MatchInner, layout: "absolute-fill", schema: { ...Interactive.backgroundSchema } });

// "But your old phone is in the hallway, running Ultrasense. It's a sonar." ("sonar" at 3.8 s)
const SensorInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      <Backdrop />
      {/* Top-down hallway: your door at the top, the stairs at the bottom, the phone between. */}
      <div style={{ position: "absolute", left: 140, right: 140, top: 160, height: 1120, border: "3px solid rgba(250,250,250,0.15)", borderRadius: 40 }} />
      <Interactive.Div
        name="Door"
        style={{ position: "absolute", top: 120, left: 340, width: 400, padding: "18px 0", textAlign: "center", backgroundColor: "#27272a", border: "3px solid #fafafa", borderRadius: 16, fontFamily: "Geist Mono", fontWeight: 500, fontSize: 34, color: "#fafafa", letterSpacing: "0.12em" }}
      >
        YOUR ROOM
      </Interactive.Div>
      <Interactive.Div
        name="Stairs label"
        style={{ position: "absolute", top: 1200, left: 0, right: 0, textAlign: "center", fontFamily: "Geist Mono", fontSize: 30, color: "#71717a", letterSpacing: "0.2em" }}
      >
        STAIRS
      </Interactive.Div>
      <div style={{ position: "absolute", left: 140, top: 340, width: 800, height: 800, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <SonarRings size={760} />
        <Shockwave at={3.8} size={760} color="#22d3ee" />
        <svg width={90} height={150} viewBox="0 0 110 180" style={{ position: "relative" }}>
          <rect x="4" y="4" width="102" height="172" rx="20" fill="#09090b" stroke="#fafafa" strokeWidth="7" />
          <rect x="40" y="16" width="30" height="6" rx="3" fill="#52525b" />
        </svg>
        <Interactive.Div
          name="Mom"
          style={{
            position: "absolute",
            width: 70,
            height: 70,
            borderRadius: 35,
            backgroundColor: "#f87171",
            boxShadow: "0 0 60px rgba(248,113,113,0.7)",
            opacity: interpolate(frame, [0.8 * fps, 1.2 * fps], [0, 1], clamp),
            translate: interpolate(frame, [0.8 * fps, 5.5 * fps], ["150px 440px", "40px -330px"], { ...clamp, easing: Easing.bezier(0.42, 0, 0.58, 1) }),
          }}
        />
      </div>
      <div style={{ position: "absolute", left: 80, right: 80, top: 1360, display: "flex", flexDirection: "column", alignItems: "center", gap: 30 }}>
        <Interactive.Div name="Line 1" style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 64, color: "#fafafa", textAlign: "center" }}>
          <PopText text="Your old phone guards the hallway." start={0.3} stagger={0.06} />
        </Interactive.Div>
        <Interactive.Div name="Line 2" style={{ fontFamily: "Merriweather", fontWeight: 900, fontSize: 96, color: "#22d3ee" }}>
          <PopText text="It’s a sonar." start={3.8} stagger={0.1} />
        </Interactive.Div>
      </div>
    </>
  );
};
export const Sensor = Interactive.create({ Component: SensorInner, layout: "absolute-fill", schema: { ...Interactive.backgroundSchema } });

// A monitor showing a dim game, used by the Alert and Save scenes.
const Monitor = ({ children }: { readonly children: React.ReactNode }) => (
  <div style={{ position: "relative", width: 920, height: 600, borderRadius: 28, border: "10px solid #3f3f46", backgroundColor: "#0c0c0e", overflow: "hidden", boxShadow: "0 40px 120px rgba(0,0,0,0.6)" }}>
    {children}
  </div>
);
const GameScreen = () => (
  <div style={{ position: "absolute", inset: 0, background: "radial-gradient(circle at 50% 60%, #1e293b, #0c0c0e 70%)", display: "flex", alignItems: "center", justifyContent: "center" }}>
    <svg width={160} height={160} viewBox="0 0 100 100" opacity={0.6}>
      <circle cx="50" cy="50" r="30" fill="none" stroke="#fafafa" strokeWidth="2" />
      <path d="M50 4v22M50 74v22M4 50h22M74 50h22" stroke="#fafafa" strokeWidth="2.5" strokeLinecap="round" />
    </svg>
    <div style={{ position: "absolute", top: 24, left: 30, fontFamily: "Geist Mono", fontSize: 26, color: "#22d3ee" }}>1 KILL TO WIN</div>
  </div>
);

// "The second someone heads for your door, your screen lights up." ("lights up" at 2.5 s)
const AlertInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      <Backdrop glow="rgba(251,191,36,0.12)" />
      <Interactive.Div name="Line 1" style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 64, color: "#fafafa", textAlign: "center", padding: "0 80px", marginBottom: 80 }}>
        <PopText text="Someone heads for your door?" start={0.3} stagger={0.06} />
      </Interactive.Div>
      <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "center" }}>
        <Shockwave at={2.5} size={1400} color="#fbbf24" />
        <Monitor>
          <GameScreen />
          <Interactive.Div
            name="Alert toast"
            style={{
              position: "absolute",
              left: 40,
              right: 40,
              top: 40,
              padding: "28px 34px",
              borderRadius: 22,
              backgroundColor: "#18181b",
              border: "3px solid #fbbf24",
              display: "flex",
              flexDirection: "column",
              gap: 10,
              translate: interpolate(frame, [2.5 * fps, 2.8 * fps], ["0px -320px", "0px 0px"], { ...clamp, easing: Easing.bezier(0.34, 1.56, 0.64, 1) }),
            }}
          >
            <div style={{ fontFamily: "Inter", fontWeight: 700, fontSize: 46, color: "#fbbf24" }}>🔔 Movement in the hallway</div>
            <div style={{ fontFamily: "Merriweather", fontWeight: 700, fontSize: 56, color: "#fafafa" }}>Was this you?</div>
          </Interactive.Div>
        </Monitor>
      </div>
      <Interactive.Div name="Line 2" style={{ fontFamily: "Merriweather", fontWeight: 900, fontSize: 80, color: "#fbbf24", marginTop: 90 }}>
        <PopText text="Your screen lights up." start={2.5} stagger={0.07} />
      </Interactive.Div>
    </>
  );
};
export const Alert = Interactive.create({ Component: AlertInner, layout: "absolute-fill", schema: { ...Interactive.backgroundSchema } });

// "Alt-tab. Homework open. Crisis averted." (1.5 s and 2.9 s)
const SaveInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      <Backdrop glow="rgba(74,222,128,0.1)" />
      <Interactive.Div name="Alt-tab" style={{ fontFamily: "Geist Mono", fontWeight: 500, fontSize: 84, color: "#fafafa", marginBottom: 70 }}>
        <PopText text="ALT + TAB" start={0.25} stagger={0.05} by="letter" />
      </Interactive.Div>
      <Glitch at={0.3} duration={0.3}>
        <Monitor>
          {/* The game cuts to a homework document the moment Alt+Tab is pressed. */}
          {frame < 0.4 * fps ? (
            <GameScreen />
          ) : (
            <div style={{ position: "absolute", inset: 0, backgroundColor: "#fafafa", padding: "50px 60px", display: "flex", flexDirection: "column", gap: 22 }}>
              <div style={{ fontFamily: "Merriweather", fontWeight: 700, fontSize: 44, color: "#18181b" }}>History essay: draft 3</div>
              {[100, 92, 96, 70, 88, 94, 60].map((w, i) => (
                <div key={i} style={{ height: 18, width: `${w}%`, borderRadius: 9, backgroundColor: "#d4d4d8" }} />
              ))}
            </div>
          )}
        </Monitor>
      </Glitch>
      <Interactive.Div name="Homework open" style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 64, color: "#a1a1aa", marginTop: 80 }}>
        <PopText text="Homework open." start={1.5} stagger={0.08} />
      </Interactive.Div>
      <Interactive.Div
        name="Crisis averted"
        style={{
          marginTop: 40,
          fontFamily: "Merriweather",
          fontWeight: 900,
          fontSize: 100,
          color: "#09090b",
          backgroundColor: "#4ade80",
          padding: "16px 44px",
          borderRadius: 24,
          opacity: interpolate(frame, [2.9 * fps, 2.95 * fps], [0, 1], clamp),
          scale: interpolate(frame, [2.9 * fps, 3.2 * fps], [2.4, 1], { ...clamp, easing: Easing.bezier(0.34, 1.56, 0.64, 1) }),
          rotate: interpolate(frame, [2.9 * fps, 3.2 * fps], ["-12deg", "-3deg"], clamp),
        }}
      >
        Crisis averted.
      </Interactive.Div>
    </>
  );
};
export const Save = Interactive.create({ Component: SaveInner, layout: "absolute-fill", schema: { ...Interactive.backgroundSchema } });

// "Ultrasense. Never get caught off guard again."
const OutroInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      <Backdrop glow="rgba(250,250,250,0.12)" />
      <div style={{ position: "relative", display: "flex", justifyContent: "center", alignItems: "center", marginBottom: 56 }}>
        <Shockwave at={0.05} size={1600} />
        <Interactive.Div
          name="Logo"
          style={{ scale: interpolate(frame, [0, 0.4 * fps], [0.2, 1], { ...clamp, easing: Easing.bezier(0.34, 1.56, 0.64, 1), output: "perceptual-scale" }) }}
        >
          <Logo size={240} />
        </Interactive.Div>
      </div>
      <Interactive.Div name="Wordmark" style={{ fontFamily: "Merriweather", fontWeight: 900, fontSize: 168, color: "#fafafa", letterSpacing: "-0.03em" }}>
        <PopText text="Ultrasense" by="letter" start={0.2} stagger={0.035} />
      </Interactive.Div>
      <Interactive.Div name="Tagline" style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 60, color: "#fafafa", textAlign: "center", padding: "0 80px", marginTop: 50 }}>
        <PopText text="Never get caught off guard again." start={1.3} stagger={0.06} />
      </Interactive.Div>
      <Interactive.Div
        name="Small print"
        style={{ fontFamily: "Geist Mono", fontSize: 34, color: "#71717a", marginTop: 50, textAlign: "center", lineHeight: 1.5, opacity: interpolate(frame, [2.2 * fps, 2.8 * fps], [0, 1], clamp) }}
      >
        No camera · No audio recorded · No app
      </Interactive.Div>
    </>
  );
};
export const Outro = Interactive.create({ Component: OutroInner, layout: "absolute-fill", schema: { ...Interactive.backgroundSchema } });

// "Not even home? Turn on vacation mode, and Alfred gives you a call." Then the call itself
// (public/audio/mom-call-*.mp3, timed in MomRadar.tsx): ring 3.4 s, answer 5.2 s, Alfred 5.4 s,
// you 12.5 s, Alfred 15.1 s, hang-up 19.6 s.
const VacationCallInner = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <>
      <Backdrop glow="rgba(74,222,128,0.1)" />
      <div style={{ position: "absolute", top: 110, left: 80, right: 80, display: "flex", flexDirection: "column", alignItems: "center", gap: 8 }}>
        <Interactive.Div name="Not home" style={{ fontFamily: "Inter", fontWeight: 600, fontSize: 60, color: "#a1a1aa" }}>
          <PopText text="Not even home?" start={0.3} stagger={0.08} />
        </Interactive.Div>
        <Interactive.Div name="Alfred calls you" style={{ fontFamily: "Merriweather", fontWeight: 900, fontSize: 96, color: "#4ade80" }}>
          <PopText text="Alfred calls you." start={3.2} stagger={0.08} />
        </Interactive.Div>
      </div>
      <Interactive.Div
        name="Phone"
        style={{
          position: "absolute",
          top: 400,
          left: 340,
          translate: interpolate(frame, [3 * fps, 3.4 * fps], ["0px 1400px", "0px 0px"], { ...clamp, easing: Easing.bezier(0.34, 1.56, 0.64, 1) }),
        }}
      >
        <PhoneMock width={400} ringAt={3.4} answerAt={5.2} endAt={19.6} />
      </Interactive.Div>
      <div style={{ position: "absolute", top: 1280, left: 80 }}>
        <Caption
          width={920}
          fontSize={46}
          lines={[
            {
              who: "Alfred",
              text: "Hey, it's Alfred with Ultrasense. We noticed movement in your bedroom while vacation mode's on. Quick check, was that you?",
              start: 5.4,
              end: 12.3,
            },
            { who: "You", text: "Nope. That's definitely my mom.", start: 12.5, end: 14.9 },
            { who: "Alfred", text: "Alright, I'll leave that alert open and keep watching. Talk soon.", start: 15.1, end: 18.9 },
          ]}
        />
      </div>
      <Interactive.Div
        name="Still watching"
        style={{
          position: "absolute",
          top: 1700,
          left: 0,
          right: 0,
          textAlign: "center",
          fontFamily: "Geist Mono",
          fontSize: 36,
          color: "#4ade80",
          opacity: interpolate(frame, [19.7 * fps, 20 * fps], [0, 1], clamp),
        }}
      >
        ✓ Bedroom alert logged · still watching
      </Interactive.Div>
    </>
  );
};
export const VacationCall = Interactive.create({
  Component: VacationCallInner,
  layout: "absolute-fill",
  schema: { ...Interactive.backgroundSchema },
});
