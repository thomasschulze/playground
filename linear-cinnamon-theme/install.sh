#!/usr/bin/env bash
# Install the Linear themes for the current user.
#
#   ./install.sh            copy Linear-Light and Linear-Dark to ~/.themes
#   ./install.sh dark       ... and switch Cinnamon to Linear-Dark
#   ./install.sh light      ... and switch Cinnamon to Linear-Light
#   ./install.sh remove     delete both themes from ~/.themes
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
target="$HOME/.themes"   # read by Cinnamon, Muffin and GTK alike

remove() {
  rm -rf "$target/Linear-Light" "$target/Linear-Dark"
  echo "Linear-Themes entfernt."
}

install_themes() {
  mkdir -p "$target"
  for theme in Linear-Light Linear-Dark; do
    rm -rf "$target/$theme"
    cp -r "$here/themes/$theme" "$target/$theme"
  done
  echo "Installiert nach $target"
}

apply() {
  local theme="$1" scheme="$2"
  gsettings set org.cinnamon.theme name "$theme"
  gsettings set org.cinnamon.desktop.interface gtk-theme "$theme"
  gsettings set org.cinnamon.desktop.wm.preferences theme "$theme"
  # libadwaita apps only follow the light/dark preference
  gsettings set org.x.apps.portal color-scheme "$scheme" 2>/dev/null || true
  gsettings set org.gnome.desktop.interface color-scheme "$scheme" 2>/dev/null || true
  echo "Aktiv: $theme"
}

case "${1:-}" in
  "")     install_themes ;;
  dark)   install_themes; apply Linear-Dark prefer-dark ;;
  light)  install_themes; apply Linear-Light prefer-light ;;
  remove) remove ;;
  *)      sed -n '2,8p' "$0"; exit 1 ;;
esac
