// Serve webview/ and common/ together at the exact registered publisher origin.
// Put the ad iframe directly in the existing HTTPS app document; do not nest a cross-origin bridge iframe.
export {MaxAdController} from '../common/hosted/max-ad-controller.mjs';
