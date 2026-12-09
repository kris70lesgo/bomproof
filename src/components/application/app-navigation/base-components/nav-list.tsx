"use client";

// Adapted from Untitled UI's sidebar-navigation-base (MIT).
import type { NavItemType } from "../config";
import { NavItemBase } from "./nav-item";

export function NavList({ items, activeUrl, expandedGroups = [], searching = false }: {
  items: NavItemType[];
  activeUrl: string;
  expandedGroups?: string[];
  searching?: boolean;
}) {
  return (
    <ul className="untitled-nav-list">
      {items.map((item) => (
        <li key={item.label}>
          {item.divider ? <hr className="untitled-nav-divider" /> : item.items?.length ? (
            <details open={searching || expandedGroups.includes(item.label) || item.items.some(child => child.href === activeUrl)}>
              <NavItemBase type="collapsible" badge={item.badge} icon={item.icon}>{item.label}</NavItemBase>
              <ul className="untitled-nav-list untitled-nav-sublist">
                {item.items.map(child => (
                  <li key={child.href}>
                    <NavItemBase type="collapsible-child" href={child.href} current={child.href === activeUrl} badge={child.badge}>{child.label}</NavItemBase>
                  </li>
                ))}
              </ul>
            </details>
          ) : item.href && (
            <NavItemBase type="link" href={item.href} current={item.href === activeUrl} icon={item.icon} badge={item.badge}>{item.label}</NavItemBase>
          )}
        </li>
      ))}
    </ul>
  );
}
