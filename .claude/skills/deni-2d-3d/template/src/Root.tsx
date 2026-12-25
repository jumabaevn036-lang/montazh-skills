import React from "react";
import { Composition } from "remotion";
import { CastSheet } from "./videos/korkyt/CastSheet";
import { KorkytShort, KORKYT_FRAMES } from "./videos/korkyt/Korkyt";

// DENI 2D-3D: one composition per short. Copy src/videos/korkyt to src/videos/<name>, rename, register it here.
export const Root: React.FC = () => (
  <>
    <Composition id="KorkytShort" component={KorkytShort} durationInFrames={KORKYT_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="KorkytShort2K" component={KorkytShort} durationInFrames={KORKYT_FRAMES} fps={30} width={1440} height={2560} />
    <Composition id="KorkytCast" component={CastSheet} durationInFrames={1} fps={30} width={1080} height={1920} />
  </>
);
