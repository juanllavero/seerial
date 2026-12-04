#!/bin/bash
# Schedules (or removes) the automatic reinstall of Seerial Music on the iPhone with launchd.
#
#   pnpm mobile:auto on      every hour: if the install is 4+ days old and the iPhone is reachable,
#                            builds and installs again (new 7-day signature)
#   pnpm mobile:auto off
#   pnpm mobile:auto status
set -euo pipefail

LABEL="es.seerial.mobile-refresh"
PLIST="$HOME/Library/LaunchAgents/$LABEL.plist"
SCRIPT="$(cd "$(dirname "$0")" && pwd)/install-device.sh"

case "${1:-status}" in
  on)
    mkdir -p "$HOME/Library/LaunchAgents" "$HOME/.seerial"
    cat >"$PLIST" <<PLIST
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>Label</key>
	<string>$LABEL</string>
	<key>ProgramArguments</key>
	<array>
		<string>/bin/bash</string>
		<string>$SCRIPT</string>
		<string>--auto</string>
	</array>
	<key>EnvironmentVariables</key>
	<dict>
		<key>PATH</key>
		<string>$PATH</string>
		<key>HOME</key>
		<string>$HOME</string>
		<key>LANG</key>
		<string>en_US.UTF-8</string>
	</dict>
	<key>RunAtLoad</key>
	<true/>
	<key>StartInterval</key>
	<integer>3600</integer>
</dict>
</plist>
PLIST
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    launchctl bootstrap "gui/$(id -u)" "$PLIST"
    echo "Enabled. Log: ~/.seerial/mobile-install.log"
    ;;
  off)
    launchctl bootout "gui/$(id -u)/$LABEL" 2>/dev/null || true
    rm -f "$PLIST"
    echo "Disabled."
    ;;
  status)
    if launchctl print "gui/$(id -u)/$LABEL" >/dev/null 2>&1; then echo "Enabled"; else echo "Disabled"; fi
    if [ -f "$HOME/.seerial/mobile-installed-at" ]; then
      echo "Last install: $(date -r "$(cat "$HOME/.seerial/mobile-installed-at")")"
    else
      echo "Not installed from here yet"
    fi
    ;;
  *)
    echo "usage: auto-refresh.sh on|off|status" >&2
    exit 1
    ;;
esac
