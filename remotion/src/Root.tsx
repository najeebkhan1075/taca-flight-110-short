import React from "react";
import { Composition } from "remotion";
import { TacaShort, TACA_FRAMES } from "./videos/taca/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="TacaShort" component={TacaShort} durationInFrames={TACA_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
