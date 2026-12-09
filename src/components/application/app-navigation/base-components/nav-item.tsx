"use client";

// Adapted from Untitled UI's sidebar-navigation-base (MIT).
import type { ComponentType, ReactNode } from "react";
import { ChevronDown } from "@untitledui/icons";
import { Link } from "react-aria-components";

type NavItemProps = {
  icon?: ComponentType<{ className?: string }>;
  badge?: ReactNode;
  current?: boolean;
  children: ReactNode;
} & ({ type: "collapsible" } | { type: "link" | "collapsible-child"; href: string });

export function NavItemBase(props: NavItemProps) {
  const { icon: Icon, badge, current, children } = props;
  const label = <span className="untitled-nav-label">{children}</span>;
  const icon = Icon && <span className="untitled-nav-icon" aria-hidden="true"><Icon /></span>;
  const chip = badge != null && <span className="untitled-nav-badge">{badge}</span>;

  if (props.type === "collapsible") {
    return <summary className="untitled-nav-item">{icon}{label}{chip}<ChevronDown className="untitled-nav-chevron" aria-hidden="true" /></summary>;
  }

  return (
    <Link
      href={props.href}
      aria-current={current ? "page" : undefined}
      className={props.type === "collapsible-child" ? "untitled-nav-item untitled-nav-child" : "untitled-nav-item"}
    >
      {props.type === "link" && icon}
      {label}
      {chip}
    </Link>
  );
}
