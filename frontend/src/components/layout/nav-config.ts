export type NavItem = { label: string; href: string };
export type NavGroup = { heading?: string; items: NavItem[] };

export const memberNav: NavGroup[] = [
  {
    heading: "Borrow",
    items: [
      { label: "Find tools", href: "/tools" },
      { label: "My requests", href: "/my/requests" },
    ],
  },
  {
    heading: "Lend",
    items: [
      { label: "My listings", href: "/my/listings" },
      { label: "Incoming requests", href: "/my/incoming" },
    ],
  },
];

export const adminNav: NavGroup[] = [
  {
    items: [
      { label: "Overview", href: "/admin" },
      { label: "All loans", href: "/admin/loans" },
      { label: "Listings and lenders", href: "/admin/listings" },
      { label: "Activity", href: "/admin/activity" },
    ],
  },
];

// The longest matching link is the active one. "List a tool" belongs to My listings.
export function activeHref(groups: NavGroup[], pathname: string) {
  const path = pathname.startsWith("/tools/new") ? "/my/listings" : pathname;
  return groups
    .flatMap((g) => g.items)
    .map((i) => i.href)
    .filter((href) => path === href || path.startsWith(href + "/"))
    .sort((a, b) => b.length - a.length)[0];
}
