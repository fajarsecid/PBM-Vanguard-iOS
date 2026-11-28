# PBM Vanguard iOS

SwiftUI + WKWebView port of the PBM Vanguard Android WebView app. The iOS app opens `https://pbmobile.app/`, injects the bundled `logic.js` at document start, and provides a Keychain-backed `PBAndroid.getHwid()` compatibility bridge.

## Important signing limitation
GitHub Actions can compile an unsigned iOS app using a macOS runner. An unsigned IPA cannot be installed on an iPhone. Apple ID free provisioning requires signing through Xcode with the Apple ID on a Mac; the 7-day Personal Team provisioning profile must be renewed. This repository does not store Apple passwords, certificates, or private keys.

## License compatibility
The Android bridge returns an Android HWID. The iOS bridge returns a persistent `IOS_...` identifier. The license backend must allow this iOS identifier format and should treat iOS as a distinct device platform.
