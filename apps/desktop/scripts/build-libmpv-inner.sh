#!/bin/bash
# Runs INSIDE the shinchiro/archlinux container (see build-libmpv-local.ps1).
# /work     persistent volume: toolchain, sources and build dir (reused between runs)
# /patches  the patches to apply on top of mpv
# /out      where the finished mpv-dev archive is left
set -euo pipefail
export BIT=x86_64
git config --global --add safe.directory '*'
git config --global user.name build && git config --global user.email build@localhost

cd /work
[ -d winbuild ] || git clone --depth 1 https://github.com/shinchiro/mpv-winbuild-cmake winbuild
cd winbuild

# The recipe follows the master of every dependency, and ngtcp2 (HTTP/3 for curl) does not find QUIC
# in the OpenSSL it builds. mpv here only needs plain HTTP(S): leave HTTP/3 out of curl.
if grep -qiE 'ngtcp2|nghttp3|USE_ECH' packages/curl.cmake; then
  sed -i -E '/^\s+(ngtcp2|nghttp3)\s*$/d; /-DUSE_(NGHTTP3|NGTCP2|PROXY_HTTP3|ECH)=ON/d' packages/curl.cmake
fi

if [ ! -f build_$BIT/build.ninja ]; then
  cmake -DTARGET_ARCH=x86_64-w64-mingw32 -DSINGLE_SOURCE_LOCATION=$PWD/src_packages \
        -DENABLE_CCACHE=ON --fresh -G Ninja -B build_$BIT -S $PWD
fi
ninja -C build_$BIT download || true

# The recipe patches sources with `git am`, which cannot be done twice: a package that was patched
# in an earlier run (or whose `am` was left half done) goes back to the upstream commit, and its
# steps run again from the patch on. Only matters while the dependencies are still being built.
if [ ! -f build_$BIT/.deps-built ]; then
  for d in src_packages/*/; do
    n=$(basename "$d")
    [ "$n" = "mpv" ] && continue
    git -C "$d" am --abort 2>/dev/null || true
    if [ -n "$(git -C "$d" rev-list '@{u}..HEAD' 2>/dev/null)" ]; then
      echo "Resetting patched $n"
      git -C "$d" reset --hard '@{u}' -q
      find "build_$BIT/packages/$n-prefix/src/$n-stamp" -type f \( -name "*-patch" -o -name "*-configure" -o -name "*-build" -o -name "*-install" -o -name "*-done" \) -delete 2>/dev/null || true
    fi
  done
fi

if [ ! -f build_$BIT/install/bin/cross-gcc ]; then
  echo "=== Building the toolchain (first run only) ==="
  ninja -C build_$BIT -j${NINJA_J:-3} gcc
fi

src=$(find src_packages -maxdepth 1 -name 'mpv' -type d | head -n1)
[ -n "$src" ] || { echo "mpv source not found"; exit 1; }
echo "=== Applying patches to $src ==="
git -C "$src" reset --hard -q
for p in /patches/*.patch; do
  echo "patch: $p"
  git -C "$src" apply --whitespace=nowarn "$p"
done

# ExternalProject only rebuilds a step whose stamp is gone: drop the build ones so that a changed
# patch is compiled again (ninja inside only recompiles what changed)
stamps=build_$BIT/packages/mpv-prefix/src/mpv-stamp
if [ -d "$stamps" ]; then
  # The meson build dir is what makes the configure step valid: without it, configure again
  [ -f build_$BIT/packages/mpv-prefix/src/mpv-build/build.ninja ] || find "$stamps" -type f -name '*-configure' -delete
  find "$stamps" -type f \( -name '*-build' -o -name '*-install' -o -name '*-done' \
       -o -name '*strip-binary*' -o -name '*copy-binary*' -o -name '*-test' \) -delete
fi

rm -rf build_$BIT/mpv-x86_64-* build_$BIT/mpv-dev-x86_64-*
echo "=== Building mpv ==="
if [ -f build_$BIT/.deps-built ] && [ -f build_$BIT/packages/mpv-prefix/src/mpv-build/build.ninja ]; then
  # Dependencies are done: only compile what the patches changed (no ExternalProject: it would
  # patch the dependencies again)
  ninja -C build_$BIT/packages/mpv-prefix/src/mpv-build -j${NINJA_J:-3}
fi
ninja -C build_$BIT -j${NINJA_J:-3} mpv
touch build_$BIT/.deps-built

echo "=== Packaging ==="
rm -rf build_$BIT/mpv-debug* build_$BIT/mpv*.7z
ninja -C build_$BIT -j${NINJA_J:-3} mpv-packaging
mkdir -p /out
cp -f build_$BIT/mpv*.7z /out/
ls -la /out
echo "=== Done ==="
