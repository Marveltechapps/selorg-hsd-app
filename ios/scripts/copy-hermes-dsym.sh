#!/bin/sh
# Copies the prebuilt Hermes dSYM that matches the Hermes framework embedded in
# this build into the archive, so App Store Connect can symbolicate Hermes.
# React Native publishes the symbols separately from the framework tarball and
# Xcode does not pick them up on its own.
#
# Supports both layouts:
#   - hermes.framework   (RN <= 0.79), artifact com.facebook.react:react-native-artifacts:<RN version>
#   - hermesvm.framework (RN >= 0.8x), artifact com.facebook.hermes:hermes-ios:<HERMES_VERSION_NAME>
# The UUID of the embedded binary is compared with the dSYM, so a Hermes
# upgrade that does not match fails the archive instead of uploading bad symbols.

set -eu

if [ "${PLATFORM_NAME:-}" != "iphoneos" ]; then
  echo "note: Skipping Hermes dSYM copy for platform ${PLATFORM_NAME:-unknown}"
  exit 0
fi

case "${CONFIGURATION:-}" in
  *Debug*) VARIANT="debug" ;;
  *Release*) VARIANT="release" ;;
  *)
    echo "error: Cannot map configuration '${CONFIGURATION:-}' to a Hermes dSYM variant." >&2
    exit 1
    ;;
esac

RN_PATH="${REACT_NATIVE_PATH:-${PODS_ROOT}/../../node_modules/react-native}"
FRAMEWORKS_DIR="${TARGET_BUILD_DIR}/${FRAMEWORKS_FOLDER_PATH}"
MAVEN_REPO="${ENTERPRISE_REPOSITORY:-https://repo1.maven.org/maven2}"
MAVEN_REPO="${MAVEN_REPO%/}"

if [ -f "${FRAMEWORKS_DIR}/hermesvm.framework/hermesvm" ]; then
  FW="hermesvm"
  VERSION_FILE="${RN_PATH}/sdks/hermes-engine/version.properties"
  HERMES_VERSION="$(grep '^HERMES_VERSION_NAME=' "${VERSION_FILE}" | head -n 1 | cut -d= -f2- | tr -d '[:space:]')"
  TARBALL_NAME="hermes-ios-${HERMES_VERSION}-hermes-framework-dSYM-${VARIANT}.tar.gz"
  URL="${MAVEN_REPO}/com/facebook/hermes/hermes-ios/${HERMES_VERSION}/${TARBALL_NAME}"
elif [ -f "${FRAMEWORKS_DIR}/hermes.framework/hermes" ]; then
  FW="hermes"
  HERMES_VERSION="$(sed -n 's/^[[:space:]]*"version":[[:space:]]*"\([^"]*\)".*/\1/p' "${RN_PATH}/package.json" | head -n 1)"
  TARBALL_NAME="react-native-artifacts-${HERMES_VERSION}-hermes-framework-dSYM-${VARIANT}.tar.gz"
  URL="${MAVEN_REPO}/com/facebook/react/react-native-artifacts/${HERMES_VERSION}/${TARBALL_NAME}"
else
  echo "error: No embedded hermes.framework or hermesvm.framework in ${FRAMEWORKS_DIR}." >&2
  echo "error: This phase must run after [CP] Embed Pods Frameworks." >&2
  exit 1
fi

if [ -z "${HERMES_VERSION}" ]; then
  echo "error: Could not determine the Hermes version for ${FW}.framework" >&2
  exit 1
fi

HERMES_BIN="${FRAMEWORKS_DIR}/${FW}.framework/${FW}"
FRAMEWORK_UUID="$(dwarfdump --uuid "${HERMES_BIN}" | awk '/\(arm64\)/ { print $2; exit }' | tr '[:lower:]' '[:upper:]')"
if [ -z "${FRAMEWORK_UUID}" ]; then
  echo "error: Could not read an arm64 UUID from ${HERMES_BIN}" >&2
  exit 1
fi

CACHE_DIR="${HOME}/Library/Caches/Selorg/hermes-dsyms"
TARBALL="${CACHE_DIR}/${TARBALL_NAME}"
EXTRACT_DIR="${CACHE_DIR}/extracted-${FW}-${HERMES_VERSION}-${VARIANT}"
DSYM="${EXTRACT_DIR}/iphoneos/${FW}.framework.dSYM"

mkdir -p "${CACHE_DIR}"
if [ ! -f "${TARBALL}" ]; then
  echo "note: Downloading Hermes ${VARIANT} dSYM ${HERMES_VERSION}"
  curl -fL --retry 3 --retry-delay 2 -o "${TARBALL}.partial" "${URL}"
  mv "${TARBALL}.partial" "${TARBALL}"
fi

if [ ! -d "${DSYM}/Contents/Resources/DWARF" ]; then
  mkdir -p "${EXTRACT_DIR}"
  tar -xzf "${TARBALL}" -C "${EXTRACT_DIR}" "./iphoneos/${FW}.framework.dSYM"
fi

DSYM_UUID="$(dwarfdump --uuid "${DSYM}" | awk '/\(arm64\)/ { print $2; exit }' | tr '[:lower:]' '[:upper:]')"
if [ "${DSYM_UUID}" != "${FRAMEWORK_UUID}" ]; then
  echo "error: Hermes dSYM UUID ${DSYM_UUID:-missing} does not match framework UUID ${FRAMEWORK_UUID}" >&2
  echo "error: binary: ${HERMES_BIN}" >&2
  echo "error: dSYM:   ${DSYM}" >&2
  exit 1
fi

copy_dsym() {
  dest_dir="$1"
  if [ -z "${dest_dir}" ] || [ "${dest_dir}" = "/" ]; then
    return 0
  fi
  mkdir -p "${dest_dir}"
  rm -rf "${dest_dir}/${FW}.framework.dSYM"
  ditto "${DSYM}" "${dest_dir}/${FW}.framework.dSYM"
  echo "note: Copied ${FW}.framework.dSYM (${DSYM_UUID}) to ${dest_dir}"
}

if [ -z "${DWARF_DSYM_FOLDER_PATH:-}" ]; then
  echo "error: DWARF_DSYM_FOLDER_PATH is unset; the Hermes dSYM cannot be added to the archive." >&2
  exit 1
fi

copy_dsym "${DWARF_DSYM_FOLDER_PATH}"

if [ -n "${BUILT_PRODUCTS_DIR:-}" ] && [ "${BUILT_PRODUCTS_DIR}" != "${DWARF_DSYM_FOLDER_PATH}" ]; then
  copy_dsym "${BUILT_PRODUCTS_DIR}"
fi

if [ -n "${ARCHIVE_PATH:-}" ]; then
  copy_dsym "${ARCHIVE_PATH}/dSYMs"
fi
