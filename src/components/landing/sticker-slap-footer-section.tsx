"use client"

import StickerSlapFooter from "@/components/ui/sticker-slap-footer"
import { RyoMark } from "@/components/ui/ryo-mark"

export default function StickerSlapFooterSection() {
  return (
    <StickerSlapFooter
      wordmark="bomproof"
      navLabel="Start audit" navHref="/bomproof"
      chatLabel="View source" chatHref="https://github.com/kris70lesgo/bomproof"
      jobsLabel="Workspace" jobs={[{title:"Firmware audit",href:"/bomproof"},{title:"BOM Explorer",href:"/bomproof/explorer"}]}
      officeLabel="Project" address={["IoT firmware inventory verification", "Local CycloneDX comparison"]}
      mapLabel="Audit History" mapHref="/bomproof/history"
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
