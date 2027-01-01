# Google Maps: blank pin picker

Key presence, native SDK support, and Google's authorization are separate checks. A nonempty environment variable does not prove that its key is valid. No real key or `.env` file was inspected in this change, and no Google/cloud requests were made.

## What the app now checks

| Visible state | Meaning | Action |
| --- | --- | --- |
| “This app build does not include Google Maps” | The installed binary lacks the registered native view required by this maps package (`RNMapsGoogleMapView` on iOS, `RNMapsMapView` on Android). An older binary can have a different, incompatible maps component. | Build and install a compatible native Travide app. Changing `.env` or clearing Metro alone cannot add native code. |
| “Google Maps is not configured in this build” | The platform's public configuration flag is absent/false. This is a presence check, not key validation. | Set the correct native map variable in the mobile build environment, then rebuild/reinstall. |
| Map loading times out | The map did not signal that its tiles loaded. Native/config checks passed, but this does not identify whether connectivity or Google authorization failed. | Retry on a working connection, then check the SDK/key restrictions below. |
| Tiles load and a marker can be placed | The runtime rendering path works for this device. | Select a location and choose **Use this pin**. |

The picker mounts after the modal is presented and a nonzero map container is measured. Its map fills that container explicitly. It waits for tile loading rather than interpreting `onMapReady` as proof of valid credentials. Missing native support shows an explanation without mounting an unsupported native view.

## iPhone setup

1. Use `GOOGLE_MAPS_IOS_KEY` in the **mobile** build environment. `GOOGLE_ROUTES_API_KEY` and `GOOGLE_PLACES_API_KEY` belong to backend requests and do not configure the native basemap.
2. In the Google Cloud project that owns the iOS key, check billing and enable **Maps SDK for iOS**. Restrict the key to that API and the iOS bundle ID **`com.travide.app`**. Do not use Android, browser-referrer, or server-IP application restrictions for an iOS key.
3. The existing `react-native-maps` Expo plugin receives `iosGoogleMapsApiKey` from that variable. Changing it requires a **new native build**, not just a JavaScript reload.
4. If using Expo Go, its installed native SDKs cannot be changed by this project's `.env`. Use a Travide development/release build that includes the required Google Maps view. The app's new native-view check reports the actual installed capability.
5. Build iOS locally on a configured Mac with `npx expo run:ios`, or use your existing EAS iOS development-build workflow from Windows. Cloud signing/build setup was not created or changed here. Install the resulting build and test the pin picker on the phone.

## Android setup

Use `GOOGLE_MAPS_ANDROID_KEY`, enable **Maps SDK for Android**, and restrict its application access to package **`com.travide.app`** with the signing-certificate fingerprint for the installed build. Keep Android and iOS keys separate. The existing plugin receives `androidGoogleMapsApiKey`; rebuild/reinstall after changing native map configuration. A configured local Android toolchain can use `npx expo run:android`.

Never share keys, full environment files, signed requests, or credential-bearing logs. If the map still fails, the new visible message and whether you use Expo Go, a development build or a release build are enough to choose the next diagnostic step without disclosing a key.
