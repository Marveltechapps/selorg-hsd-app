#!/usr/bin/env node
/**
 * Re-applies 16 KB page-size build patches to react-native@0.75.4 after npm install.
 * Safe to run repeatedly (idempotent string replaces).
 */
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..', 'node_modules', 'react-native');
if (!fs.existsSync(root)) {
  console.error('react-native not installed');
  process.exit(1);
}

function replaceInFile(rel, pairs) {
  const file = path.join(root, rel);
  let text = fs.readFileSync(file, 'utf8');
  let changed = false;
  for (const [from, to] of pairs) {
    if (text.includes(to)) continue;
    if (!text.includes(from)) {
      console.warn(`skip (pattern missing): ${rel}`);
      continue;
    }
    text = text.replace(from, to);
    changed = true;
  }
  if (changed) {
    fs.writeFileSync(file, text);
    console.log(`patched ${rel}`);
  } else {
    console.log(`ok ${rel}`);
  }
}

replaceInFile('ReactAndroid/build.gradle.kts', [[
`            "-DANDROID_STL=c++_shared",
            "-DANDROID_TOOLCHAIN=clang",
            // Due to https://github.com/android/ndk/issues/1693 we're losing Android
            // specific compilation flags. This can be removed once we moved to NDK 25/26
            "-DANDROID_USE_LEGACY_TOOLCHAIN_FILE=ON")`,
`            "-DANDROID_STL=c++_shared",
            "-DANDROID_TOOLCHAIN=clang",
            // 16 KB page-size support (Google Play / Android 15+). Backported from RN 0.76+.
            "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON")
        // NDK 27 clang treats VLAs in C++ as errors; RN 0.75 MethodInvoker still uses them.
        cppFlags("-Wno-error=vla-cxx-extension", "-Wno-vla-cxx-extension")`
]]);

replaceInFile('ReactAndroid/hermes-engine/build.gradle.kts', [[
`            "-DHERMES_ENABLE_INTL=True",
            // Due to https://github.com/android/ndk/issues/1693 we're losing Android
            // specific compilation flags. This can be removed once we moved to NDK 25/26
            "-DANDROID_USE_LEGACY_TOOLCHAIN_FILE=ON")`,
`            "-DHERMES_ENABLE_INTL=True",
            // 16 KB page-size support (Google Play / Android 15+). Backported from RN 0.76+.
            "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON")`
]]);

replaceInFile('gradle/libs.versions.toml', [
  // NDK 27.1 + ANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES (NDK 28 breaks RN 0.75 Folly).
  ['ndkVersion = "26.1.10909125"', 'ndkVersion = "27.1.12297006"'],
  ['ndkVersion = "28.2.13676358"', 'ndkVersion = "27.1.12297006"'],
  ['agp = "8.5.0"', 'agp = "8.10.1"'],
  ['fbjni = "0.6.0"', 'fbjni = "0.7.0"'],
  ['fresco = "3.2.0"', 'fresco = "3.4.0"'],
]);

replaceInFile('ReactAndroid/hermes-engine/build.gradle.kts', [[
`          // We flatten the unzip as the tarball contains a \`facebook-hermes-<SHA>\`
          // folder at the top level.
          if (this.path.startsWith("facebook-hermes-")) {
            this.path = this.path.substringAfter("/")
          }`,
`          // We flatten the unzip as the tarball contains a \`facebook-hermes-<SHA>\`
          // or \`meta-hermes-<SHA>\` folder at the top level.
          if (this.path.startsWith("facebook-hermes-") || this.path.startsWith("meta-hermes-")) {
            this.path = this.path.substringAfter("/")
          }`
]]);

// Windows: sdkmanager ships as sdkmanager.bat — RN 0.75 only looked for the Unix name.
replaceInFile('ReactAndroid/hermes-engine/build.gradle.kts', [[
`fun getSDKManagerPath(): String {
  val metaSdkManagerPath = File("\${getSDKPath()}/cmdline-tools/latest/bin/sdkmanager")
  val ossSdkManagerPath = File("\${getSDKPath()}/tools/bin/sdkmanager")
  return when {
    metaSdkManagerPath.exists() -> metaSdkManagerPath.absolutePath
    ossSdkManagerPath.exists() -> ossSdkManagerPath.absolutePath
    else -> throw GradleException("Could not find sdkmanager executable.")
  }
}`,
`fun getSDKManagerPath(): String {
  val metaSdkManagerPath = File("\${getSDKPath()}/cmdline-tools/latest/bin/sdkmanager")
  val metaSdkManagerBat = File("\${getSDKPath()}/cmdline-tools/latest/bin/sdkmanager.bat")
  val ossSdkManagerPath = File("\${getSDKPath()}/tools/bin/sdkmanager")
  val ossSdkManagerBat = File("\${getSDKPath()}/tools/bin/sdkmanager.bat")
  return when {
    metaSdkManagerBat.exists() -> metaSdkManagerBat.absolutePath
    metaSdkManagerPath.exists() -> metaSdkManagerPath.absolutePath
    ossSdkManagerBat.exists() -> ossSdkManagerBat.absolutePath
    ossSdkManagerPath.exists() -> ossSdkManagerPath.absolutePath
    else -> throw GradleException("Could not find sdkmanager executable.")
  }
}`
]]);

// Windows: building host hermesc needs MSVC/nmake. Use the prebuilt win64 hermesc
// shipped with react-native and synthesize ImportHermesc.cmake so the NDK
// libhermes build (with flexible page sizes) can still run from source.
replaceInFile('ReactAndroid/hermes-engine/build.gradle.kts', [[
`val configureBuildForHermes by
    tasks.registering(Exec::class) {
      dependsOn(installCMake)
      workingDir(hermesDir)
      inputs.dir(hermesDir)
      outputs.files(hermesBuildOutputFileTree)
      commandLine(
          windowsAwareCommandLine(
              cmakeBinaryPath,
              if (Os.isFamily(Os.FAMILY_WINDOWS)) "-GNMake Makefiles" else "",
              "-S",
              ".",
              "-B",
              hermesBuildDir.toString(),
              "-DJSI_DIR=" + jsiDir.absolutePath))
    }

val buildHermesC by
    tasks.registering(Exec::class) {
      dependsOn(configureBuildForHermes)
      workingDir(hermesDir)
      inputs.files(hermesBuildOutputFileTree)
      outputs.file(hermesCOutputBinary)
      commandLine(
          windowsAwareCommandLine(
              cmakeBinaryPath,
              "--build",
              hermesBuildDir.toString(),
              "--target",
              "hermesc",
              "-j",
              ndkBuildJobs,
          ))
    }`,
`val usePrebuiltHermesc = Os.isFamily(Os.FAMILY_WINDOWS)
val prebuiltHermesc = File(reactNativeRootDir, "sdks/hermesc/win64-bin/hermesc.exe")

val configureBuildForHermes by
    tasks.registering {
      dependsOn(installCMake)
      inputs.dir(hermesDir)
      outputs.files(hermesBuildOutputFileTree)
      doLast {
        if (usePrebuiltHermesc) {
          if (!prebuiltHermesc.exists()) {
            throw GradleException("Missing prebuilt hermesc at \${prebuiltHermesc.absolutePath}")
          }
          hermesBuildDir.mkdirs()
          val loc = prebuiltHermesc.absolutePath.replace("\\\\", "/")
          File(hermesBuildDir, "ImportHermesc.cmake").writeText(
              "add_executable(native-hermesc IMPORTED)\\n" +
                  "set_target_properties(native-hermesc PROPERTIES IMPORTED_LOCATION \\"\$loc\\")\\n")
          File(hermesBuildDir, "CMakeCache.txt").writeText("# prebuilt-hermesc stub\\n")
        } else {
          project.exec {
            workingDir = hermesDir
            commandLine(
                windowsAwareCommandLine(
                    cmakeBinaryPath, "-S", ".", "-B", hermesBuildDir.toString(),
                    "-DJSI_DIR=" + jsiDir.absolutePath))
          }
        }
      }
    }

val buildHermesC by
    tasks.registering {
      dependsOn(configureBuildForHermes)
      inputs.files(hermesBuildOutputFileTree)
      outputs.file(hermesCOutputBinary)
      doLast {
        hermesCOutputBinary.parentFile.mkdirs()
        if (usePrebuiltHermesc) {
          prebuiltHermesc.copyTo(File(hermesCOutputBinary.parentFile, "hermesc.exe"), overwrite = true)
          prebuiltHermesc.copyTo(hermesCOutputBinary, overwrite = true)
        } else {
          project.exec {
            workingDir = hermesDir
            commandLine(
                windowsAwareCommandLine(
                    cmakeBinaryPath, "--build", hermesBuildDir.toString(),
                    "--target", "hermesc", "-j", ndkBuildJobs))
          }
        }
      }
    }`
]]);

// Hermes CMake requires Python; pass PYTHON_EXECUTABLE from the environment when set.
replaceInFile('ReactAndroid/hermes-engine/build.gradle.kts', [[
`            // 16 KB page-size support (Google Play / Android 15+). Backported from RN 0.76+.
            "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON")

        targets("libhermes")`,
`            // 16 KB page-size support (Google Play / Android 15+). Backported from RN 0.76+.
            "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON")
        System.getenv("PYTHON_EXECUTABLE")?.let {
          arguments("-DPYTHON_EXECUTABLE=\${it.replace("\\\\", "/")}", "-DPython_EXECUTABLE=\${it.replace("\\\\", "/")}")
        }

        targets("libhermes")`
]]);

// Normalize Windows paths for CMake (\\R escapes) and skip host unit tests.
replaceInFile('ReactAndroid/hermes-engine/build.gradle.kts', [[
`            "-DIMPORT_HERMESC=\${File(hermesBuildDir, "ImportHermesc.cmake").toString()}",
            "-DJSI_DIR=\${jsiDir}",`,
`            // Forward slashes: CMake treats \\R etc. as invalid escapes on Windows.
            "-DIMPORT_HERMESC=\${File(hermesBuildDir, "ImportHermesc.cmake").absolutePath.replace("\\\\", "/")}",
            "-DJSI_DIR=\${jsiDir.absolutePath.replace("\\\\", "/")}",`
], [
`            "-DHERMES_ENABLE_INTL=True",
            // 16 KB page-size support (Google Play / Android 15+). Backported from RN 0.76+.
            "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON")`,
`            "-DHERMES_ENABLE_INTL=True",
            "-DHERMES_ENABLE_TEST_SUITE=OFF",
            // 16 KB page-size support (Google Play / Android 15+). Backported from RN 0.76+.
            "-DANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON")`
]]);

console.log('RN 16KB patches applied.');
