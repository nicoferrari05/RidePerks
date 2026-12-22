import { PlatformThemeSync } from "./theme";

// Sets the platform theme before the first paint (no light flash for dark
// users). Claro or Oscuro when chosen, else the device's setting (Auto).
// Mirrors preference() and resolve() in theme.tsx.
const preload = `(function(){var t=null;try{var s=localStorage.getItem("rp_app_theme");if(s==="dark"||s==="light")t=s}catch(e){}if(!t)t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.rpTheme=t})()`;

export default function PlatformThemeScript({ nonce }: { nonce?: string }) {
  return (
    <>
      {/* The browser hides a script's nonce from the page, so React would
          find it "changed". */}
      <script nonce={nonce} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: preload }} />
      <PlatformThemeSync />
    </>
  );
}
