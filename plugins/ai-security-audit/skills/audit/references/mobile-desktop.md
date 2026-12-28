# Mobile and desktop software

The user owns the device and can read, change and replay everything on it. Client code is an interface, not a security boundary.

## Mobile

### Inspect the shipped file, not only the source (MOB-01, 06)
Examine the actual APK/AAB or IPA the owner supplies: strings, JS bundle, assets, plist, manifest, native libraries, entitlements, embedded URLs. Decoding your own app to review it is fine. Look for provider keys, staging hosts, debug menus, source maps, test accounts.

Move secret-bearing calls (LLM, payment, email, admin) to a backend that authenticates the user and applies quotas. Obfuscation slows readers and does not hide a key.

### Storage (MOB-02)
- iOS Keychain with the strictest usable accessibility, such as `kSecAttrAccessibleWhenUnlockedThisDeviceOnly`. Keychain items can survive uninstall.
- Android: key in Keystore, encrypted data outside. Jetpack Security Crypto (EncryptedSharedPreferences) is deprecated, so check the current recommendation before adding it.
- React Native: SecureStore or Keychain library, not AsyncStorage. Flutter: flutter_secure_storage, not shared_preferences.
- Check databases, caches, WebView storage, logs, notifications, keyboard cache, screenshots in the app switcher, clipboard and cloud backup.

### Network (MOB-03)
No cleartext and no custom trust manager that accepts all. Certificate pinning is a trade-off: value for high-risk apps, outage risk for everyone. If used, pin public keys, ship a backup pin, plan rotation and offer an update path. Lack of pinning alone is low or info.

### Platform (MOB-04)
- Android exported activities, services, receivers and providers; mutable PendingIntent; FileProvider paths; task hijacking.
- iOS URL schemes can be claimed by another app: use Universal Links. Android: verified App Links.
- OAuth via system browser with PKCE, never an embedded WebView.
- WebView: no untrusted content with a JS bridge, no universal file access, validate navigation.

### Trust decisions (MOB-05, 07)
Purchases are verified on the server with the store API. Biometric success must unlock a key and not merely return true. Play Integrity and App Attest raise attacker cost and need server verification with a nonce. Have a server-controlled minimum version. Over-the-air JS bundles run in the app with its full rights: protect that publisher account like a signing key and enable code signing.

## Desktop and "software only"

### Update chain (DSK-01), usually the greatest risk
Signed installer, signed update manifest, version check against rollback, verification before launch, private staging folder to prevent file swap between check and use. Code-signing key in HSM or cloud signing with approval. Test: a modified update must be refused.

### Electron and Tauri (DSK-02)
Current supported version; `contextIsolation: true`, `sandbox: true`, `nodeIntegration: false`, `webSecurity: true`; preload exposes named functions and never raw `ipcRenderer`; the main process validates sender and arguments; block unexpected navigation and new windows; `shell.openExternal` only for allowed schemes; review fuses. Any XSS in a loose Electron app may mean code execution. Tauri: least capabilities and narrow file and shell scopes.

### Local attack surface (DSK-03, 04)
- Localhost HTTP servers are reachable by any website the user visits: require a random token, check Host and Origin, bind to loopback only.
- Named pipes and sockets: ACL plus peer identity. Privileged helper: minimal commands, verify caller, no arbitrary path or command.
- Windows: unquoted service path, writable program folder, DLL load from current directory, `ProgramData` permissions. macOS: hardened runtime, notarisation, privileged helper checks. Linux: setuid, polkit, writable units, D-Bus policy.
- Secrets: DPAPI, Credential Manager, Keychain, libsecret. An embedded API key in a desktop binary is public.
- File parsers, custom protocol handlers and plugins process hostile input.

### Native and .NET (DSK-05)
C/C++: sanitizers and fuzzing on parsers, integer checks before allocation, compiler hardening. .NET: no BinaryFormatter, safe JSON settings, no reflection load from writable paths; obfuscation is not secrecy. Python and Node bundles can be unpacked.

### Offline and licence checks (DSK-06)
A determined user can bypass local licence checks. Decide which loss is acceptable. Signed licence files with an embedded public key are reasonable; a shared symmetric secret is not. Never let licensing harm user data or open remote control.
