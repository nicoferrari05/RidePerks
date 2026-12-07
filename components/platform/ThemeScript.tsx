import { PlatformThemeSync } from "./theme";

// Sets the platform theme before the first paint (no light flash for dark
// users). Claro or Oscuro when chosen, else the device's setting (Auto).
// Mirrors preference() and resolve() in theme.tsx.
const preload = `(function(){var t=null;try{var s=localStorage.getItem("rp_app_theme");if(s==="dark"||s==="light")t=s}catch(e){}if(!t)t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.rpTheme=t})()`;

export default function PlatformThemeScript() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: preload }} />
      <PlatformThemeSync />
    </>
  );
}
