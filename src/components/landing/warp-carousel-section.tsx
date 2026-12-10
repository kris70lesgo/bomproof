"use client";

import * as React from "react";
import { WarpCarousel } from "@/components/ui/warp-carousel";

/** Warp Carousel filling the preview. */
export default function WarpCarouselDemo() {
  return (
    <div className="landing-warp relative w-full overflow-hidden">
      <WarpCarousel background="#f7f7f5" />
    </div>
  );
}
