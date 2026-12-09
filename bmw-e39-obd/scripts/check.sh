#!/usr/bin/env bash
# Full local validation: formatting, unit tests, lint and a debug build.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
./gradlew spotlessCheck testDebugUnitTest lintDebug assembleDebug --stacktrace
