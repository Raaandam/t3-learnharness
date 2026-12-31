#!/bin/sh
# Installs LearnHarness for T3 Code on macOS and Linux. Run it again to update.
#   curl -fsSL https://raw.githubusercontent.com/Raaandam/t3-learnharness/main/integrations/t3/install.sh | sh
# LEARNHARNESS_DIR chooses another folder than ~/t3-learnharness.
set -eu

fail() { echo "$1" >&2; exit 1; }

main() {
  dir=${LEARNHARNESS_DIR:-$HOME/t3-learnharness}
  command -v git >/dev/null || fail "Install Git first: https://git-scm.com/downloads"
  { command -v node && command -v npm; } >/dev/null || fail "Install Node.js first: https://nodejs.org"
  [ "$(node -p 'process.versions.node.split(".")[0] >= 20')" = true ] || fail "LearnHarness needs Node.js 20 or newer: https://nodejs.org"
  if [ -d "$dir/.git" ]; then
    echo "Updating LearnHarness in $dir"
    git -C "$dir" pull --ff-only
  elif [ -e "$dir" ]; then
    fail "$dir exists already. Set LEARNHARNESS_DIR to another folder."
  else
    echo "Installing LearnHarness in $dir"
    git clone --single-branch --filter=blob:none "${LEARNHARNESS_REPO:-https://github.com/Raaandam/t3-learnharness.git}" "$dir"
  fi
  cd "$dir"
  npm run t3:setup
}

main
