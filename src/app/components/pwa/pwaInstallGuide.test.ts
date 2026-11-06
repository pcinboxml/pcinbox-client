import assert from "node:assert/strict";
import test from "node:test";
import { chromeIntentUrl, getInstallGuide } from "./pwaInstallGuide.ts";

const androidChrome =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
const androidFirefox =
  "Mozilla/5.0 (Android 14; Mobile; rv:130.0) Gecko/130.0 Firefox/130.0";
const androidEdge =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 EdgA/130.0.0.0";
const androidSamsung =
  "Mozilla/5.0 (Linux; Android 14; SAMSUNG SM-S911B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/26.0 Chrome/122.0.0.0 Mobile Safari/537.36";
const androidOpera =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36 OPR/85.0.0.0";
const androidWhatsApp =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36 WhatsApp/2.24.20.0";
const androidWebView =
  "Mozilla/5.0 (Linux; Android 14; Pixel 8; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/130.0.0.0 Mobile Safari/537.36";
const windowsChrome =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const windowsEdge =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0";
const windowsFirefox =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:130.0) Gecko/20100101 Firefox/130.0";
const windowsOpera =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 OPR/115.0.0.0";
const iphoneSafari =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1";
const macChrome =
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";

test("Android muestra el menú de cada navegador", () => {
  assert.match(getInstallGuide(androidChrome)?.text ?? "", /Instalar app/);
  assert.match(getInstallGuide(androidFirefox)?.text ?? "", /Instalar/);
  assert.match(getInstallGuide(androidEdge)?.text ?? "", /Instalar aplicación/);
  assert.match(getInstallGuide(androidSamsung)?.text ?? "", /Pantalla de inicio/);
  assert.match(getInstallGuide(androidOpera)?.text ?? "", /pantalla de inicio/);
  assert.equal(getInstallGuide(androidChrome)?.openInChrome, undefined);
});

test("Windows muestra el menú de cada navegador", () => {
  assert.match(getInstallGuide(windowsChrome)?.text ?? "", /Instalar página como app/);
  assert.match(getInstallGuide(windowsEdge)?.text ?? "", /Aplicaciones/);
  assert.match(getInstallGuide(windowsFirefox)?.text ?? "", /barra de direcciones/);
  assert.match(getInstallGuide(windowsOpera)?.text ?? "", /Instalar PCInbox/);
  assert.match(
    getInstallGuide(windowsChrome, { brave: true })?.text ?? "",
    /Instalar PCInbox/,
  );
});

test("WhatsApp y el visor interno abren Chrome", () => {
  assert.equal(getInstallGuide(androidWhatsApp)?.openInChrome, true);
  assert.equal(getInstallGuide(androidWebView)?.openInChrome, true);
  assert.equal(
    chromeIntentUrl("https://pcinbox.com.mx/principal?a=1"),
    "intent://pcinbox.com.mx/principal?a=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fpcinbox.com.mx%2Fprincipal%3Fa%3D1;end",
  );
});

test("iPhone usa Compartir y Mac no muestra pasos fijos", () => {
  assert.match(getInstallGuide(iphoneSafari)?.text ?? "", /Compartir/);
  assert.equal(getInstallGuide(macChrome), null);
});
