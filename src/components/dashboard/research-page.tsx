import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import "./research-page.css";

export function ResearchPage({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  return (
    <main className="finance-explore">
      <div className="research-frame">
        <header className="research-header">
          <Link href="/bomproof" className="research-back"><ArrowLeft size={15} aria-hidden="true" /> Dashboard</Link>
          <h1>{title}</h1>
          <p>{intro}</p>
        </header>
        {children}
      </div>
    </main>
  );
}
