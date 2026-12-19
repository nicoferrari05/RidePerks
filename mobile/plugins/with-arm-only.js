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
//  * Two workers still weren't enough: every native module's CMake build
//    runs ninja with one clang per core plus two, and Skia's and
//    reanimated's files take over a GB each. A ninja job pool caps each
//    module at one compile and one link at a time (two compiles still ran
//    the drivers' build out of memory on December 19, 2026; Comercios passed).
const { withGradleProperties, withProjectBuildGradle } = require("expo/config-plugins");

const MARK = "// RidePerks: native compile job pools (plugins/with-arm-only.js)";
const POOLS = `
${MARK}
subprojects { sub ->
  def pools = {
    sub.android.defaultConfig.externalNativeBuild.cmake.arguments(
      "-DCMAKE_JOB_POOLS=compile=1;link=1",
      "-DCMAKE_JOB_POOL_COMPILE=compile",
      "-DCMAKE_JOB_POOL_LINK=link"
    )
  }
  // withId runs now or when the plugin is applied, whatever the order the
  // projects are evaluated in (React Native's root plugin evaluates :app first).
  sub.plugins.withId("com.android.library") { pools() }
  sub.plugins.withId("com.android.application") { pools() }
}
`;

const PROPERTIES = {
  reactNativeArchitectures: "arm64-v8a,armeabi-v7a",
  "org.gradle.workers.max": "2",
  "kotlin.daemon.jvmargs": "-Xmx2g -XX:MaxMetaspaceSize=512m",
};

module.exports = function withArmOnly(config) {
  config = withProjectBuildGradle(config, (cfg) => {
    if (!cfg.modResults.contents.includes(MARK)) cfg.modResults.contents += POOLS;
    return cfg;
  });
  return withGradleProperties(config, (cfg) => {
    cfg.modResults = cfg.modResults.filter((item) => !(item.type === "property" && item.key in PROPERTIES));
    for (const [key, value] of Object.entries(PROPERTIES)) cfg.modResults.push({ type: "property", key, value });
    return cfg;
  });
};
