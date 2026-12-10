import WarpCarouselSection from "@/components/landing/warp-carousel-section";
import DitherOrbSection from "@/components/landing/dither-orb-section";
import EarlyAccessSection from "@/components/landing/early-access-pass-cta-section";
import StickerSlapFooterSection from "@/components/landing/sticker-slap-footer-section";
import { DashboardActionGuard } from "@/components/landing/dashboard-action-guard";
import "./landing.css";

export default function LandingPage() {
  return (
    <DashboardActionGuard>
      <div className="landing-page" id="top">
        <main>
          <section aria-label="BOMProof" className="landing-kindred">
            <iframe title="BOMProof — Verify firmware inventories" src="/landing/kindred.html" />
          </section>
          <section id="platform" aria-label="Warp Carousel">
            <WarpCarouselSection />
          </section>
          <section id="marketplace" aria-label="Illustrative BOM comparison" className="landing-distill">
            <iframe title="BOMProof — Compare declarations and evidence" src="/landing/distill.html" />
          </section>
          <section id="creators" aria-labelledby="risk-preview-title" className="landing-orb">
            <DitherOrbSection />
          </section>
          <section id="early-access" aria-label="Start your audit" className="landing-access">
            <EarlyAccessSection />
          </section>
        </main>
        <div id="company">
          <StickerSlapFooterSection />
        </div>
      </div>
    </DashboardActionGuard>
  );
}
