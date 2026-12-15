# Existing HTML/WebView app

1. Serve the real WebView app document from the same registered HTTPS publisher origin as common/hosted/config.js. Do not use file://, a null origin or fake base URLs in live mode.
2. Preserve common/hosted and webview relative paths. Import the controller directly into the existing app document. Do not nest a cross-origin hosted bridge iframe inside another app origin: MAX's frame-ancestors policy checks all ancestors.
3. Include config.js and the ad CSS scoped/adapted to your app. The example's CSS applies global demo page styles; do not blindly overwrite your real application's styles.
4. Add one container to each screen:

```html
<div id="home-ad"></div>
<div id="servers-ad"></div>
<div id="menu-ad"></div>
```

5. Initialize and control them from your route code:

```js
import {MaxAdController} from './max-webview-ads.mjs';
const home = new MaxAdController(document.getElementById('home-ad'), 'home', window.MAXMobileConfig);
const servers = new MaxAdController(document.getElementById('servers-ad'), 'servers', window.MAXMobileConfig);
const menu = new MaxAdController(document.getElementById('menu-ad'), 'menu', window.MAXMobileConfig);
// Explicitly set only the current route active.
home.setActive(true); servers.setActive(false); menu.setActive(false);
// On route exit/cover/background, call setActive(false). At final removal, call dispose().
```

6. Place Home/Servers containers below content and above env(safe-area-inset-bottom); place Menu below actions in the full-page Menu. Keep the server list scrollable above the ad. example-app.html/mjs is a complete small route/layout demonstration.
7. Configure the actual native WebView shell to allow the app's trusted HTTPS document, block unsafe main-frame navigation, and handle user-initiated target=_blank MAX click URLs in the external browser. Use the matching Android/iOS/Flutter/RN adapter patterns. An HTML snippet cannot configure a native shell's popup/navigation policy.

If CSP is set, allow the app's own scripts and the configured MAX origin in connect-src/frame-src while retaining the rest of the application's policy and nonce rules. Keep referrer policy origin for MAX iframe requests. No billing pixel or audience SDK needs to be added by the page.
