"use client";
import { useRouter } from "next/navigation";
import { EarlyAccessPassCta } from "@/components/ui/early-access-pass-cta";
import { RyoMark } from "@/components/ui/ryo-mark";
export default function AuditCta() {
 const router = useRouter();
 return <div className="flex w-full items-center justify-center bg-background px-6 py-12 text-foreground sm:px-10 sm:py-20"><EarlyAccessPassCta
 className="max-w-[1040px]" brand={{name:"BOMProof",mark:<RyoMark style={{width:12,height:18}} />}}
 eyebrow="Local firmware audit" heading="Start with the evidence."
 lead="Compare a supplier BOM with a firmware inventory. Inspect software, cryptography, and AI components."
 note="Local prototype. No account required. Your files stay in this browser."
 placeholder="Audit name (optional)" submitLabel="Open workspace"
 onSubmit={() => {router.push("/bomproof/compare");}}
 /></div>;
}
