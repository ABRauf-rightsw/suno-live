# Dependency compatibility

| Component | Selected version | Verification |
|---|---|---|
| PHP | 8.3.33, ~8.3.0 with Composer platform 8.3.0 | Local runtime |
| Composer | 2.10.2 | validate, check-platform-reqs and audit |
| Laravel / Sanctum / Reverb | 12.77.0 / 4.5.0 / 1.15.0 | Installed from lock, private socket smoke test |
| MySQL | 8.4.3 InnoDB | Migrations, import, parallel debits |
| RTC signer | [Agora Tools](https://github.com/AgoraIO/Tools/tree/d9b93a53e4e2c6b4d035e3bb824b6ce8f0e052e0/DynamicKey/AgoraDynamicKey/php/src) AccessToken2 007 | MIT source under third_party, local require path and random_int salt. Signed payload tests |
| Node / React Native / React | 24.19 / 0.89.0 / 19.3.0 | Bare CLI project, npm lock |
| React Native SVG | 15.16.2 | Native vector illustration and locally bundled Lucide icons |
| Reanimated / Worklets | 4.9.0 / 0.15.0 | Declared for React Native 0.87–0.89 on the New Architecture. Babel plugin `react-native-worklets/plugin`. Used for CSS keyframes, layout entrances and springs; Jest uses the bundled mock |
| Keyboard Controller | 1.25.1 (MIT) | Keeps focused fields above the keyboard under Android edge-to-edge, where adjustResize no longer resizes the window. KeyboardProvider wraps the app; forms use KeyboardAwareScrollView, chat uses its KeyboardAvoidingView and the room dock a KeyboardStickyView. Jest uses the bundled mock |
| React Native Video | 6.20.0 (MIT) | Plays uploaded MP4/WebM full-screen gift animations on a TextureView with screen blending, muted mixing and a timeout fallback to the built-in scene |
| Fresco animated GIF / WebP | 3.9.0 | Matches the Fresco version bundled with React Native 0.89 so uploaded animated gift icons play in Image |
| Outfit font | Static Medium–ExtraBold TTF | SIL Open Font License (mobile/src/assets/outfit-license.txt), bundled in Android assets; iOS uses system weights |
| Agora React Native | 4.6.4 with native 4.6.4 | ARM64 native debug build passed. Two-device acceptance required |
| Android | Temurin 17, SDK and build tools 37, min API 24, NDK 28.2.13676358, CMake 3.22.1 | See project status |
| Gradle / Kotlin | Wrapper 9.4.1 / 2.3.21 | Local debug assembly passed |

Use PHP extensions openssl, ctype, curl, dom, fileinfo, filter, hash, json, mbstring, pcre, PDO, pdo_mysql, session, tokenizer, XML, zip and zlib. Enable intl and GD for localization and image testing. Keep the exact lock files. The Android package platforms;android-37.0 is selected by the SDK manager. AGP 9.2.1 uses React Native template compatibility flags for Kotlin and the legacy DSL. Review them before AGP 10. The CLI template pins ESLint 8 and Jest 29. Their development dependency tree includes a glob advisory. Upgrade the template and test runner together before release. Avoid forced audit downgrades.
