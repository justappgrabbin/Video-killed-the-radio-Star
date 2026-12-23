#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_JAR:?Set ANDROID_JAR to Android API 35 android.jar}"
: "${BUILD_TOOLS:?Set BUILD_TOOLS to Android build-tools 35.0.0 directory}"
JAVA_HOME=${JAVA_HOME:-$(dirname "$(dirname "$(readlink -f "$(command -v java)")")")}
export JAVA_HOME
mkdir -p build/classes build/dex build/assets
rm -rf build/assets/web build/dex/* build/classes/*
cp -a ../toonflow-morph-drama/dist build/assets/web
cp ../prism-bridge/build/prism.jar build/prism-android.jar
zip -qd build/prism-android.jar 'prism/bridge/BridgeKt*' || true
CP="$ANDROID_JAR:build/prism-android.jar:$(printf '%s:' ../prism-bridge/build/runtime/*.jar)"
if command -v javac >/dev/null; then javac -source 17 -target 17 -cp "$CP" -d build/classes src/main/java/org/indiverse/video/MainActivity.java; else : "${ECJ_JAR:?Set ECJ_JAR to Eclipse compiler 3.39.0 if javac is unavailable}"; java -jar "$ECJ_JAR" -source 8 -target 8 -proc:none -bootclasspath "$ANDROID_JAR" -cp "$CP" -d build/classes src/main/java/org/indiverse/video/MainActivity.java; fi
rm -f build/activity.jar
(cd build/classes; zip -qr ../activity.jar .)
"$BUILD_TOOLS/d8" --release --min-api 26 --lib "$ANDROID_JAR" --output build/dex build/activity.jar build/prism-android.jar ../prism-bridge/build/runtime/*.jar
"$BUILD_TOOLS/aapt2" link -o build/base.apk -I "$ANDROID_JAR" --manifest src/main/AndroidManifest.xml -A build/assets
(cd build/dex; zip -q -j ../base.apk classes*.dex)
"$BUILD_TOOLS/zipalign" -f 4 build/base.apk build/aligned.apk
if [[ ! -f build/debug.keystore ]]; then keytool -genkeypair -keystore build/debug.keystore -storepass android -keypass android -alias androiddebugkey -dname 'CN=INDIVERSE debug' -keyalg RSA -keysize 2048 -validity 3650; fi
"$BUILD_TOOLS/apksigner" sign --ks build/debug.keystore --ks-pass pass:android --key-pass pass:android --out build/INDIVERSE-Video-v0.2-debug.apk build/aligned.apk
"$BUILD_TOOLS/apksigner" verify --verbose build/INDIVERSE-Video-v0.2-debug.apk
"$BUILD_TOOLS/aapt2" dump badging build/INDIVERSE-Video-v0.2-debug.apk | head -15
