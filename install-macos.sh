#!/bin/sh
# Installs the updater and a launchd agent that rebuilds the sidebar after each T3 update.
# usage: ./install-macos.sh [native.js|view.js]
set -eu
cd "$(dirname "$0")"
view=${1:-native.js}
[ -f "$view" ] || { echo "Unknown view: $view" >&2; exit 1; }
app=${T3_APP:-$(ls -d /Applications/T3\ Code*.app)}
[ -f "$app/Contents/Resources/app.asar" ] || { echo "Set T3_APP to your T3 Code app" >&2; exit 1; }
node="$app/Contents/MacOS/$(defaults read "$app/Contents/Info" CFBundleExecutable)"
dir=$HOME/.local/share/t3-sidebar
plist=$HOME/Library/LaunchAgents/t3-sidebar.plist

mkdir -p "$dir" "$HOME/Library/LaunchAgents"
cp update.py source.js view.js native.js "$dir/"
rm -f "$plist"
plutil -create xml1 "$plist"
plutil -insert Label -string t3-sidebar "$plist"
plutil -insert ProgramArguments -json '["/usr/bin/python3"]' "$plist"
plutil -insert ProgramArguments.1 -string "$dir/update.py" "$plist"
plutil -insert EnvironmentVariables -json '{"ELECTRON_RUN_AS_NODE":"1"}' "$plist"
plutil -insert EnvironmentVariables.T3_APP -string "$app" "$plist"
plutil -insert EnvironmentVariables.T3_SIDEBAR_NODE -string "$node" "$plist"
plutil -insert EnvironmentVariables.T3_SIDEBAR_VIEW -string "$view" "$plist"
plutil -insert RunAtLoad -bool true "$plist"
plutil -insert StartInterval -integer 300 "$plist"
plutil -insert StandardOutPath -string "$dir/update.log" "$plist"
plutil -insert StandardErrorPath -string "$dir/update.log" "$plist"

launchctl bootout "gui/$(id -u)/t3-sidebar" 2>/dev/null || true
launchctl bootstrap "gui/$(id -u)" "$plist"
echo "Installed. Log: $dir/update.log"
