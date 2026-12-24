import type { Branch } from "@/lib/map-area";

// The shape of /api/app/business/manage (the owner's editable data).
export type Manage = {
  /** Which business this is. Missing from older servers. */
  business_id?: string;
  info: {
    name: string;
    description: string;
    address: string;
    phone: string;
    category: string;
    /** Read-only: RidePerks sets branches. Missing from older servers. */
    branches?: Branch[];
  };
  pending_change: boolean;
  /** Seven days, domingo first; each null (closed) or [open, close]. */
  hours: ([string, string] | null)[] | null;
  logo: { path: string; url: string } | null;
  photos: { path: string; url: string }[];
  /** Everyone who runs it. Missing from older servers. */
  owners?: { user_id: string; full_name: string }[];
  staff: { user_id: string; full_name: string }[];
};

export const MANAGE_PATH = "/api/app/business/manage";
