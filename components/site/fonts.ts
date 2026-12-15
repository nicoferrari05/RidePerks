import { Plus_Jakarta_Sans } from "next/font/google";

// Closest Google face to the RidePerks wordmark: wide, round, geometric.
// Shared by the public site (SiteShell) and its error pages (StatusPage).
export const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-jakarta",
});
