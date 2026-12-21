// The iPhone's start-up picture, complete from the first instant.
//
// Why (December 21, 2026, the user's request): expo-splash-screen only draws
// one centred picture on a plain colour, so opening the app showed the logo
// alone and then jumped to the blue screen with the waves (Intro.tsx). Here
// the same waves go behind that logo in the launch storyboard, filling the
// screen exactly as Intro.tsx does (`contentFit="cover"`), so the phone's
// picture and the app's are one and the same.
//
// iPhone only: since Android 12 the system draws that first picture itself
// and accepts a plain colour and a round icon, nothing else.
//
// It edits what expo-splash-screen wrote, last of all (withFinalizedMod), and
// stops the build if that file ever changes shape, instead of shipping an app
// without its waves.
const { withFinalizedMod, IOSConfig } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");

const NAME = "SplashScreenWaves";
const VIEW = "RP-SplashWaves";
const CONTAINER = "EXPO-ContainerView";

const IMAGE_VIEW = `<imageView id="${VIEW}" userLabel="${NAME}" image="${NAME}" contentMode="scaleAspectFill" clipsSubviews="YES" userInteractionEnabled="NO" translatesAutoresizingMaskIntoConstraints="NO"><rect key="frame" x="0.0" y="0.0" width="393" height="852"/></imageView>`;
const CONSTRAINTS = ["top", "bottom", "leading", "trailing"]
  .map(
    (side) =>
      `<constraint firstItem="${VIEW}" firstAttribute="${side}" secondItem="${CONTAINER}" secondAttribute="${side}" id="${VIEW}-${side}"/>`,
  )
  .join("");

function insertAfter(xml, tag, added) {
  const at = xml.indexOf(tag);
  if (at < 0) throw new Error(`with-splash-waves: ${tag} is missing from SplashScreen.storyboard`);
  return xml.slice(0, at + tag.length) + added + xml.slice(at + tag.length);
}

/** The storyboard with the waves behind the logo. */
function addWaves(xml) {
  if (xml.includes(VIEW)) return xml;
  if (!xml.includes(`id="${CONTAINER}"`)) throw new Error(`with-splash-waves: ${CONTAINER} is missing`);
  // First among the subviews: drawn first, so the logo stays on top.
  xml = insertAfter(xml, "<subviews>", IMAGE_VIEW);
  xml = insertAfter(xml, "<constraints>", CONSTRAINTS);
  return insertAfter(xml, "<resources>", `<image name="${NAME}" width="900" height="1948"/>`);
}

module.exports = function withSplashWaves(config, { image }) {
  return withFinalizedMod(config, [
    "ios",
    (cfg) => {
      const root = cfg.modRequest.projectRoot;
      const source = IOSConfig.Paths.getSourceRoot(root);
      const set = path.join(source, "Images.xcassets", `${NAME}.imageset`);
      const file = path.basename(image);
      fs.mkdirSync(set, { recursive: true });
      fs.copyFileSync(path.resolve(root, image), path.join(set, file));
      fs.writeFileSync(
        path.join(set, "Contents.json"),
        JSON.stringify({ images: [{ idiom: "universal", filename: file }], info: { version: 1, author: "expo" } }, null, 2),
      );
      const storyboard = path.join(source, "SplashScreen.storyboard");
      fs.writeFileSync(storyboard, addWaves(fs.readFileSync(storyboard, "utf8")));
      return cfg;
    },
  ]);
};
