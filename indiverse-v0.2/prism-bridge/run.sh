#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
exec java -cp 'build/prism.jar:build/runtime/*' prism.bridge.BridgeKt
