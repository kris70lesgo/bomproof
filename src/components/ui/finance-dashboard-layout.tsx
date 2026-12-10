"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Grid03, HomeLine, PieChart03, BarChartSquare02, Wallet01 } from "@untitledui/icons";
import type { NavItemType } from "@/components/application/app-navigation/config";
import { SidebarNavigationSimple } from "@/components/application/app-navigation/sidebar-navigation/sidebar-simple";
import "./finance-dashboard-layout.css";

const overviewItems: NavItemType[] = [
  {
    label: "Workspace", icon: Grid03, items: [
      { label: "Overview", href: "/bomproof", icon: HomeLine },
      {label:"Compare BOMs",href:"/bomproof/compare",icon:PieChart03},
      {label:"Findings & evidence",href:"/bomproof/findings",icon:BarChartSquare02},
      {label:"Scan coverage",href:"/bomproof/coverage",icon:Wallet01},
      {label:"Home",href:"/",icon:HomeLine},
    ],
  },
];

function AuditWorkspaceCard() {
  return (
    <div className="untitled-nav-feature">
      <div className="untitled-nav-feature-title"><strong>Local analysis</strong><span>PRIVATE</span></div>
      <p>BOM files stay in this browser during comparison.</p>
      <progress aria-label="Local BOM analysis" value={1} max={1} />
      <Link href="https://safe-iot.com/#hackathon" target="_blank" rel="noreferrer">SafeIoT Hackathon</Link>
    </div>
  );
}

export function FinanceDashboardLayout({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [expanded, setExpanded] = useState(true);
  const atOverview = pathname.startsWith("/bomproof");

  function navigate(href: string, fromMobile: boolean) {
    if (!href.startsWith("#")) {
      router.push(href);
      return;
    }
    window.location.hash = href;
    if (!fromMobile) {
      document.getElementById(href.slice(1))?.focus({ preventScroll: true });
    }
  }

  return (
    <div className="finance-dashboard-layout" data-sidebar={expanded ? "open" : "closed"}>
      <SidebarNavigationSimple
        title="BOMProof"
        items={overviewItems}
        activeUrl={pathname}
        expandedGroups={atOverview ? ["Workspace"] : []}
        featureCard={<AuditWorkspaceCard />}
        expanded={expanded}
        onExpandedChange={setExpanded}
        navigate={navigate}
      />
      {children}
    </div>
  );
}
