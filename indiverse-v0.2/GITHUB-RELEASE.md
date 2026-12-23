# INDIVERSE v0.2 GitHub source release

This directory is the source release on a separate branch. The original repository and main branch are unchanged.

The complete verified original ZIP and debug APK are also saved privately in ChatGPT Library. For a full reproducible checkout, use the original ZIP to restore the binary voice model/runtime, prebuilt output, and other intentionally excluded generated/provenance files if needed. The complete ZIP is called INDIVERSE-Interactive-Experiential-Video-Engine-v0.2.zip (SHA256 2db902be55e1c554ae123ad0cec7223df1dde624b834c69cd1196cb826552e95). Run the following while inside this directory:

    python3 restore-release-assets.py /path/to/INDIVERSE-Interactive-Experiential-Video-Engine-v0.2.zip

The restore script verifies hashes before writing files; no existing file is overwritten if it differs. See README.md for build steps. Android compilation/signature verified, device runtime untested. Review ASSET-LICENSES.md before redistributing commercially.

The original full archive and APK remain in the user's Library, not published on GitHub. Binary dependencies for native/JVM rebuild are pulled using the pinned build script.
