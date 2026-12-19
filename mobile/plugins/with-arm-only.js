// Android builds that fit EAS's build machine (4 vCPUs, 15.6 GB).
//
// Why (December 19, 2026): the first store AABs of both apps died on EAS
// with "Gradle build daemon disappeared unexpectedly": the machine ran out
// of memory compiling native code (reanimated, worklets, Skia) while Kotlin
// compiled in parallel, and the system killed Gradle.
//  * ARM only (arm64-v8a + armeabi-v7a) instead of four ABIs: every Android
//    phone in the stores is ARM; x86/x86_64 only matter for emulators and a
//    few Chromebooks, which can still use a debug build. Play requires
//    64-bit, which arm64-v8a is. This alone wasn't enough.
//  * At most two Gradle tasks at once, and a capped Kotlin daemon, so native
//    compiles and Kotlin no longer pile up past the machine's memory.
const { withGradleProperties } = require("expo/config-plugins");

const PROPERTIES = {
  reactNativeArchitectures: "arm64-v8a,armeabi-v7a",
  "org.gradle.workers.max": "2",
  "kotlin.daemon.jvmargs": "-Xmx2g -XX:MaxMetaspaceSize=512m",
};

module.exports = function withArmOnly(config) {
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter((item) => !(item.type === "property" && item.key in PROPERTIES));
    for (const [key, value] of Object.entries(PROPERTIES)) cfg.modResults.push({ type: "property", key, value });
    return cfg;
  });
};
