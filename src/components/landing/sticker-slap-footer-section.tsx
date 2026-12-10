"use client"

import StickerSlapFooter from "@/components/ui/sticker-slap-footer"
import { RyoMark } from "@/components/ui/ryo-mark"

export default function StickerSlapFooterSection() {
  return (
    <StickerSlapFooter
      wordmark="bomproof"
      navLabel="Start audit" navHref="/bomproof/compare"
      chatLabel="View source" chatHref="https://github.com/kris70lesgo/bomproof"
      jobsLabel="Workspace" jobs={[{title:"Compare BOMs",href:"/bomproof/compare"},{title:"Findings & evidence",href:"/bomproof/findings"}]}
      officeLabel="Project" address={["IoT firmware inventory verification", "Local CycloneDX comparison"]}
      mapLabel="Scan coverage" mapHref="/bomproof/coverage"
      email="" note="BOMProof research prototype. Review evidence and scanner limits."
      socials={[]} credits={[{role:"project",name:"BOMProof"}]}
      homeHref="/#top"
      logoMark={<RyoMark className="ssf-brand-mark" />}
      paper="var(--landing-surface)"
      panel="transparent"
      cream="#171717"
      height="0px"
    />
  )
}
