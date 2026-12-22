// The iPhone's start-up picture: one image, waves and logo together.
//
// Why (December 21, 2026, the user's request): the logo must never show
// alone, not even for an instant. In version 1.0.1 the waves were a second
// image behind Expo's logo, and the phone still showed the logo alone for
// about a quarter of a second. Two things here make that impossible:
//  * There is no separate logo in the launch screen any more. Intro.tsx shows
//    this same file, filling the screen the same way, right after.
//  * iOS keeps a photo of the launch screen it already knows, also after an
//    update, and files it under the storyboard's name. Here the name carries
//    a fingerprint of the picture, so a new picture is always a new screen.
//
// iPhone only: since Android 12 the system draws that first picture itself
// and accepts a plain colour and a round icon, nothing else.
//
// It runs after everything else (withFinalizedMod) and stops the build if
// Expo's files ever change shape, instead of shipping the old screen.
const { withFinalizedMod, IOSConfig } = require("expo/config-plugins");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const OLD = "SplashScreen";

/** The launch screen: the picture over the brand's blue, edge to edge. */
const storyboard = (image) => `<?xml version="1.0" encoding="UTF-8"?>
<document type="com.apple.InterfaceBuilder3.CocoaTouch.Storyboard.XIB" version="3.0" toolsVersion="24093.7" targetRuntime="iOS.CocoaTouch" propertyAccessControl="none" useAutolayout="YES" launchScreen="YES" useTraitCollections="YES" useSafeAreas="YES" colorMatched="YES" initialViewController="RP-StartUp-Controller">
    <device id="retina6_12" orientation="portrait" appearance="light"/>
    <dependencies>
        <deployment identifier="iOS"/>
        <plugIn identifier="com.apple.InterfaceBuilder.IBCocoaTouchPlugin" version="24053.1"/>
        <capability name="documents saved in the Xcode 8 format" minToolsVersion="8.0"/>
    </dependencies>
    <scenes>
        <scene sceneID="RP-StartUp-Scene">
            <objects>
                <viewController id="RP-StartUp-Controller" sceneMemberID="viewController">
                    <view key="view" userInteractionEnabled="NO" contentMode="scaleToFill" insetsLayoutMarginsFromSafeArea="NO" id="RP-StartUp-View">
                        <rect key="frame" x="0.0" y="0.0" width="393" height="852"/>
                        <autoresizingMask key="autoresizingMask" flexibleMaxX="YES" flexibleMaxY="YES"/>
                        <subviews>
                            <imageView clipsSubviews="YES" userInteractionEnabled="NO" contentMode="scaleAspectFill" image="${image}" translatesAutoresizingMaskIntoConstraints="NO" id="RP-StartUp-Image">
                                <rect key="frame" x="0.0" y="0.0" width="393" height="852"/>
                            </imageView>
                        </subviews>
                        <color key="backgroundColor" red="0.0" green="0.49803921568627452" blue="0.98039215686274506" alpha="1" colorSpace="custom" customColorSpace="sRGB"/>
                        <constraints>
${["top", "bottom", "leading", "trailing"]
  .map(
    (side) =>
      `                            <constraint firstItem="RP-StartUp-Image" firstAttribute="${side}" secondItem="RP-StartUp-View" secondAttribute="${side}" id="RP-StartUp-${side}"/>`,
  )
  .join("\n")}
                        </constraints>
                    </view>
                </viewController>
                <placeholder placeholderIdentifier="IBFirstResponder" id="RP-StartUp-Responder" userLabel="First Responder" sceneMemberID="firstResponder"/>
            </objects>
            <point key="canvasLocation" x="0.0" y="0.0"/>
        </scene>
    </scenes>
    <resources>
        <image name="${image}" width="430" height="932"/>
    </resources>
</document>
`;

/** Replaces in a file, and fails loudly when there was nothing to replace. */
function rewrite(file, from, to) {
  const before = fs.readFileSync(file, "utf8");
  const after = before.replace(from, to);
  if (after === before) throw new Error(`with-start-up-picture: ${from} not found in ${path.basename(file)}`);
  fs.writeFileSync(file, after);
}

module.exports = function withStartUpPicture(config, { image }) {
  return withFinalizedMod(config, [
    "ios",
    (cfg) => {
      const root = cfg.modRequest.projectRoot;
      const source = IOSConfig.Paths.getSourceRoot(root);
      const picture = fs.readFileSync(path.resolve(root, image));
      const print = crypto.createHash("sha256").update(storyboard("")).update(picture).digest("hex").slice(0, 8);
      const name = `StartUp${print}`;

      const assets = path.join(source, "Images.xcassets");
      const set = path.join(assets, `${name}.imageset`);
      fs.mkdirSync(set, { recursive: true });
      fs.writeFileSync(path.join(set, "picture.jpg"), picture);
      fs.writeFileSync(
        path.join(set, "Contents.json"),
        JSON.stringify(
          { images: [{ idiom: "universal", scale: "3x", filename: "picture.jpg" }], info: { version: 1, author: "expo" } },
          null,
          2,
        ),
      );
      // Nothing uses Expo's logo now: out of the app, so it can't show.
      fs.rmSync(path.join(assets, "SplashScreenLogo.imageset"), { recursive: true, force: true });

      fs.writeFileSync(path.join(source, `${name}.storyboard`), storyboard(name));
      fs.rmSync(path.join(source, `${OLD}.storyboard`));
      rewrite(IOSConfig.Paths.getPBXProjectPath(root), /SplashScreen\.storyboard/g, `${name}.storyboard`);
      // expo-splash-screen and expo-updates read the name from here too.
      rewrite(
        IOSConfig.Paths.getInfoPlistPath(root),
        /(<key>UILaunchStoryboardName<\/key>\s*<string>)SplashScreen(<\/string>)/,
        `$1${name}$2`,
      );
      return cfg;
    },
  ]);
};
