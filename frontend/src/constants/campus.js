export const CAMPUS_ZONES = [
  "Main Library",
  "Engineering Block",
  "Science Hall",
  "Student Union",
  "Cafeteria",
  "Academic Quad",
  "Auditorium",
  "Bookstore",
  "Innovation Lab",
  "Hostel North",
  "Hostel South",
  "Sports Complex",
  "Shuttle Stop",
  "Parking & Transit",
];

export const ITEM_CATEGORIES = [
  { value: "wallet", label: "Wallet / Purse" },
  { value: "id_card", label: "Student ID / Cards" },
  { value: "phone", label: "Phone / Tablet" },
  { value: "electronics", label: "Earbuds / Charger / Tech" },
  { value: "book", label: "Books / Notebooks" },
  { value: "keys", label: "Keys / Keychain" },
  { value: "bag", label: "Backpack / Sleeve" },
  { value: "accessory", label: "Watch / Glasses / Accessory" },
  { value: "other", label: "Other Belonging" },
];

export const CUSTODY_DESKS = [
  "Keeping with me until verified",
  "Main Library Security Desk",
  "Student Union Lost & Found Office",
  "Engineering Block Front Reception",
  "Campus Central Security Office",
  "Hostel Warden Desk",
];

export function formatCategoryLabel(value) {
  return ITEM_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

export function formatRelativeTime(isoString) {
  if (!isoString) return "";
  const date = new Date(isoString);
  const diffHours = Math.round((Date.now() - date.getTime()) / 3600000);
  if (Math.abs(diffHours) < 1) return "Just now";
  if (diffHours > 0 && diffHours < 24) return `${diffHours}h ago`;
  if (diffHours >= 24 && diffHours < 168) return `${Math.round(diffHours / 24)}d ago`;
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
}

