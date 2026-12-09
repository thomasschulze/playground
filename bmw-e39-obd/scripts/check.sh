#!/usr/bin/env bash
# Full local validation: formatting, unit tests, lint and a debug build.
# Google's Maven Central mirror goes first because Maven Central often answers
# shared cloud/CI IPs with HTTP 429.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
./gradlew -I gradle/maven-central-mirror.init.gradle.kts \
    spotlessCheck testDebugUnitTest lintDebug assembleDebug --stacktrace "$@"
