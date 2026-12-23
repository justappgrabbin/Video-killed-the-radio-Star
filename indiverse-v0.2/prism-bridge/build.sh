#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p deps build
base=https://repo.maven.apache.org/maven2
get() { local path="$1"; local out="deps/${path##*/}"; if [[ ! -s "$out" ]]; then curl -fLsS --retry 2 "$base/$path" -o "$out.tmp" && mv "$out.tmp" "$out"; fi; }
paths=(
org/jetbrains/kotlin/kotlin-compiler-embeddable/2.1.20/kotlin-compiler-embeddable-2.1.20.jar
org/jetbrains/kotlin/kotlin-stdlib/2.1.20/kotlin-stdlib-2.1.20.jar
org/jetbrains/kotlin/kotlin-script-runtime/2.1.20/kotlin-script-runtime-2.1.20.jar
org/jetbrains/kotlin/kotlin-reflect/2.1.20/kotlin-reflect-2.1.20.jar
org/jetbrains/kotlin/kotlin-daemon-embeddable/2.1.20/kotlin-daemon-embeddable-2.1.20.jar
org/jetbrains/intellij/deps/trove4j/1.0.20200330/trove4j-1.0.20200330.jar
org/jetbrains/kotlinx/kotlinx-coroutines-core-jvm/1.8.0/kotlinx-coroutines-core-jvm-1.8.0.jar
org/jetbrains/annotations/13.0/annotations-13.0.jar
com/squareup/moshi/moshi/1.15.2/moshi-1.15.2.jar
com/squareup/moshi/moshi-kotlin/1.15.2/moshi-kotlin-1.15.2.jar
com/squareup/okio/okio-jvm/3.7.0/okio-jvm-3.7.0.jar
)
pids=()
for p in "${paths[@]}"; do get "$p" & pids+=("$!"); done
for pid in "${pids[@]}"; do wait "$pid"; done
engine=../keyboard/app/src/main/java/com/example/engine
cp=$(printf '%s:' deps/{kotlin-stdlib-*,kotlin-reflect-*,moshi-*,okio-jvm-*,annotations-*}.jar)
java -cp 'deps/*' org.jetbrains.kotlin.cli.jvm.K2JVMCompiler -no-stdlib -no-reflect -jvm-target 17 -classpath "$cp" -d build/prism.jar src/*.kt "$engine"/{visual/ProceduralVisualEngine,math/MathEngine,etymology/EtymologyEngine,linguistic/LinguisticEngine,pattern/PatternEngine}.kt
mkdir -p build/runtime
cp deps/{kotlin-stdlib-*,kotlin-reflect-*,moshi-*,okio-jvm-*,annotations-*}.jar build/runtime/
