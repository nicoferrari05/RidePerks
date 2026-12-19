// Android builds compile React Native's native code for ARM only
// (arm64-v8a + armeabi-v7a) instead of the default four ABIs.
//
// Why (December 19, 2026): the first store AABs of both apps died on EAS
// with "Gradle build daemon disappeared unexpectedly": the worker ran out of
// memory compiling C++ for 4 ABIs in parallel. Every Android phone in the
// stores is ARM; x86/x86_64 only matter for emulators and a few Chromebooks,
// which can still use a debug build. Play requires 64-bit, which arm64-v8a is.
const { withGradleProperties } = require("expo/config-plugins");

const KEY = "reactNativeArchitectures";
const VALUE = "arm64-v8a,armeabi-v7a";

module.exports = function withArmOnly(config) {
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter((item) => !(item.type === "property" && item.key === KEY));
    cfg.modResults.push({ type: "property", key: KEY, value: VALUE });
    return cfg;
  });
};
