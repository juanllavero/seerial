#!/bin/bash
# Builds Seerial Music (Release, JavaScript embedded: it runs without Metro) with the code of this
# working copy and installs it on the iPhone, replacing the previous install (data is kept).
#
#   pnpm mobile:install            build and install now
#   pnpm mobile:install --auto     only if the install is old enough (used by the scheduled job)
#
# Environment: SEERIAL_IPHONE = name or UDID of the iPhone (default: the first paired physical one),
#              SEERIAL_REFRESH_DAYS = age that triggers --auto (default 4; the free Apple ID
#              signature lasts 7 days).
set -uo pipefail

cd "$(dirname "$0")/.."
MOBILE_DIR="$PWD"
STATE_DIR="$HOME/.seerial"
STAMP="$STATE_DIR/mobile-installed-at"
LOG="$STATE_DIR/mobile-install.log"
BUNDLE_ID="com.seerial.music"
REFRESH_DAYS="${SEERIAL_REFRESH_DAYS:-4}"
AUTO=0
[ "${1:-}" = "--auto" ] && AUTO=1
mkdir -p "$STATE_DIR"

notify() {
  osascript -e "display notification \"$1\" with title \"Seerial Music\"" >/dev/null 2>&1 || true
}
fail() {
  echo "ERROR: $1" >&2
  [ "$AUTO" = 1 ] && notify "$1"
  exit 1
}

if [ "$AUTO" = 1 ]; then
  exec >>"$LOG" 2>&1
  echo "=== $(date) (auto) ==="
  if [ -f "$STAMP" ]; then
    age_days=$(( ($(date +%s) - $(cat "$STAMP")) / 86400 ))
    if [ "$age_days" -lt "$REFRESH_DAYS" ]; then
      echo "Installed $age_days day(s) ago: nothing to do"
      exit 0
    fi
  fi
fi

# ── iPhone ────────────────────────────────────────────────────────────────────
JSON="$(mktemp)"
xcrun devicectl list devices --json-output "$JSON" >/dev/null 2>&1 || fail "devicectl is not available (is Xcode installed?)"
DEVICE="$(
  SEERIAL_IPHONE="${SEERIAL_IPHONE:-}" node -e '
    const { devices } = JSON.parse(require("fs").readFileSync(process.argv[1], "utf8")).result;
    const wanted = process.env.SEERIAL_IPHONE;
    const found = devices.find((d) =>
      d.hardwareProperties?.reality === "physical" &&
      d.hardwareProperties?.platform === "iOS" &&
      d.connectionProperties?.pairingState === "paired" &&
      (!wanted || d.deviceProperties?.name === wanted || d.hardwareProperties?.udid === wanted));
    if (found) console.log(found.hardwareProperties.udid + "|" + found.deviceProperties.name);
  ' "$JSON"
)"
rm -f "$JSON"
[ -n "$DEVICE" ] || fail "No paired iPhone found. Connect it (cable, or Wi-Fi sync enabled in Xcode)."
UDID="${DEVICE%%|*}"
NAME="${DEVICE#*|}"
echo "iPhone: $NAME ($UDID)"

# ── Native modules ────────────────────────────────────────────────────────────
# A new native module (listed in an expo-module.config.json) needs the pods to be installed again
if [ -n "$(find modules -name expo-module.config.json -newer ios/Pods/Manifest.lock 2>/dev/null)" ]; then
  echo "Updating pods..."
  (cd ios && pod install) >/dev/null 2>&1 || fail "pod install failed (run it by hand in apps/mobile/ios)"
fi

# ── Build ─────────────────────────────────────────────────────────────────────
# A signature is valid 7 days from when its provisioning profile was created, and Xcode keeps
# using a profile while it is still valid. For --auto the profiles of the app are moved away so a
# new one (with 7 days ahead) is requested; they come back if the build fails.
PROFILE_BACKUP=""
if [ "$AUTO" = 1 ]; then
  PROFILE_BACKUP="$(mktemp -d)"
  for dir in "$HOME/Library/MobileDevice/Provisioning Profiles" "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"; do
    [ -d "$dir" ] || continue
    for profile in "$dir"/*.mobileprovision; do
      [ -e "$profile" ] || continue
      if security cms -D -i "$profile" 2>/dev/null | grep -q "$BUNDLE_ID"; then
        mv "$profile" "$PROFILE_BACKUP/$(basename "$profile")"
        echo "$dir" >"$PROFILE_BACKUP/$(basename "$profile").dir"
      fi
    done
  done
fi
restore_profiles() {
  [ -n "$PROFILE_BACKUP" ] || return 0
  for profile in "$PROFILE_BACKUP"/*.mobileprovision; do
    [ -e "$profile" ] || continue
    mv "$profile" "$(cat "$profile.dir")/" 2>/dev/null || true
  done
}

echo "Building (Release)..."
BUILD_DIR="$MOBILE_DIR/ios/build/device"
if ! xcodebuild \
  -workspace "$MOBILE_DIR/ios/SeerialMusic.xcworkspace" \
  -scheme SeerialMusic \
  -configuration Release \
  -destination "id=$UDID" \
  -derivedDataPath "$BUILD_DIR" \
  -allowProvisioningUpdates \
  build >"$STATE_DIR/mobile-build.log" 2>&1; then
  restore_profiles
  tail -25 "$STATE_DIR/mobile-build.log"
  fail "The build failed (log: $STATE_DIR/mobile-build.log)"
fi

APP="$BUILD_DIR/Build/Products/Release-iphoneos/SeerialMusic.app"
[ -d "$APP" ] || fail "Built app not found: $APP"

# ── Install ───────────────────────────────────────────────────────────────────
echo "Installing on $NAME..."
if ! xcrun devicectl device install app --device "$UDID" "$APP"; then
  fail "Could not install on $NAME (unlock the iPhone and keep it on the same Wi-Fi as this Mac)"
fi

date +%s >"$STAMP"
echo "Done: $(date)"
[ "$AUTO" = 1 ] && notify "Updated and signed again for 7 days"
exit 0
