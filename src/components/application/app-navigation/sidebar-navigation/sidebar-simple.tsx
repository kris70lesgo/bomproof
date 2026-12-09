"use client";

// Adapted from Untitled UI React's SidebarNavigationSimple (MIT).
import { useRef, useState, type ReactNode } from "react";
import { Menu02, SearchLg, X } from "@untitledui/icons";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { Button, Dialog, DialogTrigger, Modal, ModalOverlay, RouterProvider } from "react-aria-components";
import { NavList } from "../base-components/nav-list";
import type { NavItemType } from "../config";

function SidebarContent({ items, footerItems, activeUrl, expandedGroups, featureCard }: {
  items: NavItemType[];
  footerItems: NavItemType[];
  activeUrl: string;
  expandedGroups: string[];
  featureCard?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const search = query.trim().toLowerCase();
  const matches = (label: string) => label.toLowerCase().includes(search);
  const filteredItems = search ? items.flatMap((item) => {
    if (matches(item.label)) return [item];
    const children = item.items?.filter(child => matches(child.label));
    return children?.length ? [{ ...item, items: children }] : [];
  }) : items;
  const filteredFooter = search ? footerItems.filter(item => matches(item.label)) : footerItems;

  return (
    <>
      <label className="untitled-nav-search">
        <SearchLg aria-hidden="true" />
        <input type="search" placeholder="Search" aria-label="Search dashboard navigation" value={query} onChange={event => setQuery(event.target.value)} />
      </label>
      <nav aria-label="Dashboard sections" className="untitled-nav-content">
        {search && filteredItems.length === 0 && filteredFooter.length === 0 && <p className="untitled-nav-empty" role="status">No matching pages.</p>}
        <NavList key={search ? "search" : activeUrl} items={filteredItems} activeUrl={activeUrl} expandedGroups={expandedGroups} searching={Boolean(search)} />
        <div className="untitled-nav-footer">
          {filteredFooter.length > 0 && <NavList items={filteredFooter} activeUrl={activeUrl} />}
          {!search && featureCard}
        </div>
      </nav>
    </>
  );
}

type SidebarProps = {
  title?: string;
  items: NavItemType[];
  footerItems?: NavItemType[];
  activeUrl: string;
  expandedGroups?: string[];
  featureCard?: ReactNode;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  navigate: (href: string, fromMobile: boolean) => void;
};

export function SidebarNavigationSimple({
  title = "Dashboard", items, footerItems = [], activeUrl, expandedGroups = [], featureCard, expanded, onExpandedChange, navigate,
}: SidebarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const desktopToggle = useRef<HTMLButtonElement>(null);
  const toggleLabel = expanded ? "Collapse sidebar" : "Expand sidebar";
  const contentProps = { items, footerItems, activeUrl, expandedGroups, featureCard };

  return (
    <>
      <aside className="untitled-sidebar dark-mode" aria-label="Dashboard sidebar" onKeyDown={event => {
        if (event.key === "Escape" && expanded) {
          onExpandedChange(false);
          desktopToggle.current?.focus();
        }
      }}>
        <div className="untitled-sidebar-heading">
          <span className="untitled-sidebar-title">{title}</span>
          <button ref={desktopToggle} type="button" className="untitled-sidebar-icon-button" aria-label={toggleLabel} title={toggleLabel}
            aria-expanded={expanded} aria-controls="desktop-dashboard-navigation" onClick={() => onExpandedChange(!expanded)}>
            {expanded ? <PanelLeftClose size={18} aria-hidden="true" /> : <PanelLeftOpen size={18} aria-hidden="true" />}
          </button>
        </div>
        <div id="desktop-dashboard-navigation" className="untitled-sidebar-body" hidden={!expanded}>
          <RouterProvider navigate={href => navigate(href, false)}>
            <SidebarContent {...contentProps} />
          </RouterProvider>
        </div>
      </aside>
      <div className="untitled-mobile dark-mode">
        <DialogTrigger isOpen={mobileOpen} onOpenChange={setMobileOpen}>
          <header className="untitled-mobile-heading">
            <span className="untitled-sidebar-title">{title}</span>
            <Button className="untitled-sidebar-icon-button" aria-label="Open dashboard navigation"><Menu02 aria-hidden="true" /></Button>
          </header>
          <ModalOverlay className="untitled-mobile-overlay" isDismissable>
            <Modal className="untitled-mobile-modal dark-mode">
              <Dialog className="untitled-mobile-dialog" aria-label="Dashboard navigation">
                <div className="untitled-sidebar-heading">
                  <span className="untitled-sidebar-title">Dashboard</span>
                  <Button slot="close" className="untitled-sidebar-icon-button" aria-label="Close dashboard navigation"><X aria-hidden="true" /></Button>
                </div>
                <RouterProvider navigate={href => {
                  setMobileOpen(false);
                  navigate(href, true);
                }}>
                  <SidebarContent {...contentProps} />
                </RouterProvider>
              </Dialog>
            </Modal>
          </ModalOverlay>
        </DialogTrigger>
      </div>
    </>
  );
}
