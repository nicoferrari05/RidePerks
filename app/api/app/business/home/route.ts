import {
  appOptions,
  appRoute,
  publicProfile,
  requireAppProfile,
} from "@/lib/platform/app-api";
import { mediaUrl, requireBusiness, unreadNotifications } from "@/lib/platform/data";

// The business portal's frame: which business this person runs (or works
// at), their role and every business they can switch to. Also Cuenta's data.
export const GET = appRoute(async () => {
  await requireAppProfile("business");
  const { profile, business, role, businesses } = await requireBusiness();
  return {
    profile: publicProfile(profile),
    // Logo and first photo: the app's Escanear cover and Cuenta's avatar
    // (December 10, 2026; older apps ignore them).
    business: business
      ? {
          id: business.id,
          name: business.name,
          address: business.address,
          logo: business.logo_path ? mediaUrl(business.logo_path) : null,
          photo: business.photo_paths?.[0] ? mediaUrl(business.photo_paths[0]) : null,
        }
      : null,
    role,
    businesses: businesses.map((row) => ({
      id: row.business.id,
      name: row.business.name,
    })),
    unread: await unreadNotifications(profile.id),
    support_email: process.env.SUPPORT_EMAIL || null,
  };
});

export const OPTIONS = appOptions;
