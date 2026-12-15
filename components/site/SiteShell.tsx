import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { jakarta } from "./fonts";
import Reveal from "./Reveal";
import SiteFooter from "./SiteFooter";
import SiteNav from "./SiteNav";
import "./site.css";

// Frame of every public page: font, styles, header, footer and the scroll
// reveals. Pages put their sections inside <main>.
export default function SiteShell({ children }: { children: ReactNode }) {
  return (
    <div className={cn("rpx min-h-[100dvh]", jakarta.variable)}>
      <Reveal />
      <SiteNav />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
