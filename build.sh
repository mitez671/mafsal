#!/usr/bin/env bash
set -euo pipefail
project="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
sdk="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-}}"
if [[ -z "${BUILD_TOOLS_DIR:-}" || -z "${ANDROID_JAR:-}" ]]; then
  : "${sdk:?Set ANDROID_SDK_ROOT to your Android SDK}"
fi
tools="${BUILD_TOOLS_DIR:-$sdk/build-tools/34.0.0}"
platform="${ANDROID_JAR:-$sdk/platforms/android-35/android.jar}"
output="${MAFSAL_OUTPUT:-$project/out}"
mkdir -p "$output"
output="$(cd "$output" && pwd)"
work="$(mktemp -d "$output/.build.XXXXXX")"
trap 'rm -rf "$work"' EXIT
source="$project/app/src/main"
mkdir -p "$work/classes" "$work/dex" "$work/assets"
python3 "$project/standalone.py" "$work/assets/workshop.html"
"$tools/aapt2" compile --dir "$source/res" -o "$work/res.zip"
"$tools/aapt2" link -I "$platform" --manifest "$source/AndroidManifest.xml" -A "$work/assets" \
  --version-code 2 --version-name 2.0.0 "$work/res.zip" -o "$work/unsigned.apk"
java_source="$source/java/ir/mafsal/workshop/WorkshopActivity.java"
if [[ -n "${MAFSAL_ECJ_JAR:-}" ]]; then
  java -jar "$MAFSAL_ECJ_JAR" -8 -bootclasspath "$platform:$tools/core-lambda-stubs.jar" \
    -encoding UTF-8 -d "$work/classes" "$java_source"
else
  javac --release 8 -encoding UTF-8 -classpath "$platform" -d "$work/classes" "$java_source"
fi
(cd "$work/classes" && zip -qr "$work/classes.jar" .)
"$tools/d8" --min-api 26 --lib "$platform" "$work/classes.jar" --output "$work/dex"
(cd "$work/dex" && zip -q -j "$work/unsigned.apk" classes.dex)
"$tools/zipalign" -f -p 4 "$work/unsigned.apk" "$work/aligned.apk"
key_store="${MAFSAL_KEYSTORE:-$output/mafsal-local.p12}"
key_alias="${MAFSAL_KEY_ALIAS:-mafsal}"
if [[ -z "${MAFSAL_KEYSTORE:-}" ]]; then
  export MAFSAL_KEY_PASSWORD=android
  if [[ ! -f "$key_store" ]]; then
    keytool -genkeypair -storetype PKCS12 -alias "$key_alias" -keyalg RSA -keysize 2048 \
      -validity 10000 -dname "CN=Mafsal Workshop" -storepass android -keypass android -keystore "$key_store"
  fi
else
  : "${MAFSAL_KEY_PASSWORD:?Set the password for your keystore}"
fi
"$tools/apksigner" sign --ks "$key_store" --ks-key-alias "$key_alias" --ks-pass env:MAFSAL_KEY_PASSWORD \
  --v4-signing-enabled false --out "$output/Mafsal.apk" "$work/aligned.apk"
"$tools/apksigner" verify --verbose "$output/Mafsal.apk"
cp "$work/assets/workshop.html" "$output/Mafsal.html"
