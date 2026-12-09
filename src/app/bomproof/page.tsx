import type { Metadata } from "next";
import BomProofDashboard from "@/components/BomProofDashboard";

export const metadata: Metadata = {
  title: "BOMProof — Verify the BOM against firmware evidence",
  description: "Compare a declared IoT BOM with a firmware-derived CycloneDX inventory and inspect the evidence behind every finding.",
};

export default function BomProofPage() {
  return <BomProofDashboard />;
}
