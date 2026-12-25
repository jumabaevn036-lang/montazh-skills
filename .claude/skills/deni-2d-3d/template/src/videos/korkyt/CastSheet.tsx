// Character sheet for review: Korkyt (front/side, expressions, kobyz), diggers, kid, camel with rider, snake.
import React, { useEffect, useRef } from "react";
import { AbsoluteFill } from "remotion";
import { Pen, bodyFront, bodySide, camelSide, snake, Outfit, Expr, KID, SKINS } from "./toon";
import { KORKYT, DIGGERS } from "./people";

const Cell: React.FC<{ w: number; h: number; draw: (p: Pen) => void; label?: string }> = ({ w, h, draw }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const g = ref.current!.getContext("2d")!; g.clearRect(0, 0, w, h); draw(new Pen(g)); }, [w, h, draw]);
  return <canvas ref={ref} width={w} height={h} style={{ width: w * 0.3, height: h * 0.3 }} />;
};
const exprs: Expr[] = ["neutral", "stern", "smile_closed", "shock", "nervous", "dazed"];
export const CastSheet: React.FC = () => (
  <AbsoluteFill style={{ background: "#e9e2d0", flexDirection: "row", flexWrap: "wrap", alignContent: "flex-start", padding: 20 }}>
    {exprs.map((e) => <Cell key={e} w={600} h={1000} draw={(p) => bodyFront(p, KORKYT, { mode: "stand", expr: e, seed: 3 })} />)}
    <Cell w={600} h={1000} draw={(p) => bodySide(p, KORKYT, { mode: "march", phase: 0.2, expr: "neutral", seed: 3, stride: 0.6 })} />
    <Cell w={600} h={1000} draw={(p) => bodyFront(p, KORKYT, { mode: "sit", prop: ["kobyz", 0.1], expr: "neutral", seed: 3 })} />
    <Cell w={600} h={1000} draw={(p) => bodyFront(p, KORKYT, { mode: "sit", prop: ["kobyz", 0.5], expr: "smile_closed", seed: 3, blink: 1 })} />
    <Cell w={600} h={1000} draw={(p) => bodyFront(p, KORKYT, { mode: "sit", prop: ["carve", 0.5], expr: "neutral", seed: 3, look: -0.6 })} />
    {DIGGERS.map((o: Outfit, i: number) => <Cell key={i} w={600} h={1000} draw={(p) => bodyFront(p, o, { mode: "stand", prop: ["spade", 0.4], expr: i % 2 ? "neutral" : "stern", seed: 10 + i, facing: -1 })} />)}
    <Cell w={600} h={1000} draw={(p) => bodyFront(p, { ...KID, skin: SKINS[2] }, { mode: "stand", prop: "bottle", expr: "whistle", seed: 5 })} />
    <Cell w={1600} h={1400} draw={(p) => camelSide(p, 0.15, KORKYT, undefined, "stern")} />
    <Cell w={600} h={300} draw={(p) => snake(p, 0.2, 0.0, 0)} />
    <Cell w={600} h={300} draw={(p) => snake(p, 0.4, 1, 0)} />
    <Cell w={600} h={300} draw={(p) => snake(p, 0.4, 1, 1)} />
  </AbsoluteFill>
);
