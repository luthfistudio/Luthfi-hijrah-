import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const androidMain = path.join(root, 'android', 'app', 'src', 'main');
const srcWidgets = path.join(root, 'scripts', 'android-widgets');

if (!fs.existsSync(androidMain)) {
  console.error('android/app/src/main not found; run npx cap add android first.');
  process.exit(1);
}

// 1. Copy Java widget files, resources (icons, splash, widgets, security xml), & ProGuard rules
fs.cpSync(path.join(srcWidgets, 'java'), path.join(androidMain, 'java'), {
  recursive: true,
  force: true,
});
fs.cpSync(path.join(srcWidgets, 'res'), path.join(androidMain, 'res'), {
  recursive: true,
  force: true,
});
const proguardSrc = path.join(srcWidgets, 'proguard-rules.pro');
const proguardDst = path.join(root, 'android', 'app', 'proguard-rules.pro');
if (fs.existsSync(proguardSrc)) {
  fs.copyFileSync(proguardSrc, proguardDst);
}

// 2. Patch MainActivity.java to register WidgetBridgePlugin
const mainActivityPath = path.join(
  androidMain,
  'java',
  'com',
  'luthfihijrah',
  'app',
  'MainActivity.java',
);
const mainActivitySource = `package com.luthfihijrah.app;

import android.content.pm.ApplicationInfo;
import android.content.pm.PackageInfo;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
import android.net.http.SslError;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.SslErrorHandler;
import android.webkit.WebResourceError;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;
import com.luthfihijrah.app.widgets.WidgetBridgePlugin;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.HashMap;
import java.util.Map;

public class MainActivity extends BridgeActivity {
  private static final String DIAGNOSTIC_TAG = "lh_native_diagnostic_overlay";

  private final Handler mainHandler = new Handler(Looper.getMainLooper());
  private final Object diagLock = new Object();
  private final String[] recentIntercepts = new String[3];
  private int interceptIdx = 0;
  private volatile int interceptCount = 0;
  private volatile int pageStartedCount = 0;
  private volatile int pageFinishedCount = 0;
  private volatile String lastPageEvent = "(belum ada)";
  private volatile String inFlightIntercept = "-";
  private volatile String streamState = "-";
  private volatile String lastNavError = "-";
  private volatile String lastHttpError = "-";
  private volatile String lastSslError = "-";
  private volatile String lastRenderGone = "-";

  private boolean retriedLoadOnce = false;
  private boolean userClosedDiagnostic = false;
  private boolean pageVerifiedHealthy = false;
  private String lastStep = "init";
  private String lastProbeValue = "(belum ada callback JS)";
  private String initWebViewUrl = "(belum dicek)";

  private void recordIntercept(String url, String status) {
    String shortUrl = url;
    if (shortUrl != null && shortUrl.length() > 48) {
      shortUrl = shortUrl.substring(0, 48) + "...";
    }
    synchronized (diagLock) {
      recentIntercepts[interceptIdx % recentIntercepts.length] = shortUrl + " => " + status;
      interceptIdx++;
      interceptCount++;
    }
  }

  private byte[] readAllBytes(InputStream is, int maxBytes) throws Exception {
    ByteArrayOutputStream bos = new ByteArrayOutputStream();
    byte[] buf = new byte[4096];
    int n;
    int total = 0;
    while ((n = is.read(buf)) != -1) {
      total += n;
      if (total > maxBytes) {
        throw new IllegalStateException("stream>" + maxBytes);
      }
      bos.write(buf, 0, n);
    }
    return bos.toByteArray();
  }

  private Map<String, String> sanitizeHeaders(Map<String, String> rawHeaders) {
    Map<String, String> clean = new HashMap<>();
    if (rawHeaders != null) {
      for (Map.Entry<String, String> entry : rawHeaders.entrySet()) {
        String k = entry.getKey();
        String v = entry.getValue();
        if (k == null || v == null) continue;
        String lower = k.toLowerCase();
        if ("content-length".equals(lower)
            || "transfer-encoding".equals(lower)
            || "content-encoding".equals(lower)) {
          continue;
        }
        clean.put(k, v);
      }
    }
    return clean;
  }

  private WebResourceResponse bufferHtmlResponse(
      String url, WebResourceResponse orig) {
    long start = System.currentTimeMillis();
    String mime = orig != null && orig.getMimeType() != null ? orig.getMimeType() : "text/html";
    String encoding = orig != null && orig.getEncoding() != null ? orig.getEncoding() : "UTF-8";
    int code = orig != null && orig.getStatusCode() > 0 ? orig.getStatusCode() : 200;
    String reason = orig != null && orig.getReasonPhrase() != null && !orig.getReasonPhrase().isEmpty()
        ? orig.getReasonPhrase()
        : "OK";
    Map<String, String> headers = sanitizeHeaders(orig != null ? orig.getResponseHeaders() : null);

    byte[] bytes = null;
    if (orig != null && orig.getData() != null) {
      streamState = "READING:" + url;
      try (InputStream is = orig.getData()) {
        bytes = readAllBytes(is, 2 * 1024 * 1024);
      } catch (Throwable t) {
        streamState = "READ_ERR:" + t.getClass().getSimpleName() + ":" + t.getMessage();
      }
    }

    if (bytes == null || bytes.length == 0) {
      streamState = "FALLBACK_ASSET:" + url;
      try (InputStream assetIs = getAssets().open("public/index.html")) {
        bytes = readAllBytes(assetIs, 2 * 1024 * 1024);
        mime = "text/html";
        encoding = "UTF-8";
        code = 200;
        reason = "OK";
      } catch (Throwable t) {
        streamState = "ASSET_ERR:" + t.getClass().getSimpleName() + ":" + t.getMessage();
        return orig;
      }
    }

    long elapsed = System.currentTimeMillis() - start;
    streamState = "DONE:" + bytes.length + "B/" + elapsed + "ms";
    recordIntercept(
        url,
        mime + " #" + code + " " + bytes.length + "B " + elapsed + "ms hdr=" + headers.keySet());
    return new WebResourceResponse(
        mime, encoding, code, reason, headers, new ByteArrayInputStream(bytes));
  }

  private String formatRecentIntercepts() {
    StringBuilder out = new StringBuilder();
    synchronized (diagLock) {
      out.append(interceptCount).append(" req");
      int total = Math.min(interceptCount, recentIntercepts.length);
      for (int i = 0; i < total; i++) {
        int pos = (interceptIdx - total + i + recentIntercepts.length) % recentIntercepts.length;
        if (recentIntercepts[pos] != null) {
          out.append("\\n  - ").append(recentIntercepts[pos]);
        }
      }
    }
    return out.toString();
  }

  @Override
  public void onCreate(Bundle savedInstanceState) {
    lastStep = "before_registerPlugin";
    try {
      registerPlugin(WidgetBridgePlugin.class);
      lastStep = "after_registerPlugin";
    } catch (Exception e) {
      lastStep = "registerPlugin_err:" + e.getMessage();
    }
    super.onCreate(savedInstanceState);
    lastStep = "after_super_onCreate";

    try {
      WebView webView = getSafeWebView();
      if (webView != null && this.getBridge() != null) {
        lastStep = "webview_found";
        initWebViewUrl = String.valueOf(webView.getUrl());
        boolean isDebuggable =
            (getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0;
        if (isDebuggable) {
          WebView.setWebContentsDebuggingEnabled(true);
        }
        webView.setVisibility(View.VISIBLE);
        webView.setAlpha(1f);
        webView.setBackgroundColor(Color.parseColor("#044E3B"));

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setLoadsImagesAutomatically(true);
        settings.setCacheMode(WebSettings.LOAD_DEFAULT);
        settings.setMediaPlaybackRequiresUserGesture(false);

        webView.setWebViewClient(new BridgeWebViewClient(this.getBridge()) {
          @Override
          public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            String url = request != null && request.getUrl() != null ? request.getUrl().toString() : "null";
            String path = request != null && request.getUrl() != null ? request.getUrl().getPath() : "";
            boolean isRootHtml =
                url.startsWith("https://localhost")
                    && (path == null || path.isEmpty() || "/".equals(path) || path.endsWith(".html"));
            inFlightIntercept = url;
            try {
              WebResourceResponse resp = super.shouldInterceptRequest(view, request);
              inFlightIntercept = "-";
              String mime = resp != null ? resp.getMimeType() : null;
              if (isRootHtml || (mime != null && mime.contains("text/html") && url.startsWith("https://localhost"))) {
                return bufferHtmlResponse(url, resp);
              }
              String info = resp == null ? "NULL" : (mime + " #" + resp.getStatusCode());
              recordIntercept(url, info);
              return resp;
            } catch (Throwable t) {
              inFlightIntercept = "-";
              recordIntercept(url, "ERR:" + t.getClass().getSimpleName() + ":" + t.getMessage());
              if (isRootHtml) {
                return bufferHtmlResponse(url, null);
              }
              throw t;
            }
          }

          @Override
          public void onPageStarted(WebView view, String url, Bitmap favicon) {
            pageStartedCount++;
            lastPageEvent = "started:" + url;
            super.onPageStarted(view, url, favicon);
          }

          @Override
          public void onPageFinished(WebView view, String url) {
            pageFinishedCount++;
            lastPageEvent = "finished:" + url;
            super.onPageFinished(view, url);
          }

          @Override
          public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            String reqUrl = request != null && request.getUrl() != null ? request.getUrl().toString() : "?";
            String desc = error != null ? (error.getErrorCode() + " " + error.getDescription()) : "unknown";
            lastNavError = desc + " @ " + reqUrl;
            super.onReceivedError(view, request, error);
          }

          @Override
          public void onReceivedHttpError(
              WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
            String reqUrl = request != null && request.getUrl() != null ? request.getUrl().toString() : "?";
            int code = errorResponse != null ? errorResponse.getStatusCode() : -1;
            lastHttpError = code + " @ " + reqUrl;
            super.onReceivedHttpError(view, request, errorResponse);
          }

          @Override
          public void onReceivedSslError(WebView view, SslErrorHandler handler, SslError error) {
            String errUrl = error != null ? error.getUrl() : "?";
            int primary = error != null ? error.getPrimaryError() : -1;
            lastSslError = primary + " @ " + errUrl;
            super.onReceivedSslError(view, handler, error);
          }

          @Override
          public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            if (detail != null) {
              lastRenderGone =
                  "crash=" + detail.didCrash() + " prio=" + detail.rendererPriorityAtExit();
            } else {
              lastRenderGone = "gone(null)";
            }
            return super.onRenderProcessGone(view, detail);
          }
        });

        lastStep = "onCreate_done";
      } else {
        lastStep = "webview_null";
      }
    } catch (Exception ex) {
      lastStep = "onCreate_err:" + ex.getMessage();
    }

    scheduleProbes();
  }

  @Override
  public void onResume() {
    super.onResume();
    if (!pageVerifiedHealthy && !userClosedDiagnostic) {
      scheduleProbes();
    }
  }

  private void scheduleProbes() {
    mainHandler.removeCallbacksAndMessages(null);
    mainHandler.postDelayed(() -> probeWebView(), 1500L);
    mainHandler.postDelayed(() -> {
      if (isFinishing() || isDestroyed() || userClosedDiagnostic || pageVerifiedHealthy) return;
      WebView wv = getSafeWebView();
      if (wv != null && !retriedLoadOnce && wv.getContentHeight() == 0 && wv.getProgress() <= 10) {
        retriedLoadOnce = true;
        try {
          wv.stopLoading();
          wv.loadUrl("https://localhost/");
        } catch (Exception ignored) {
        }
      }
      probeWebView();
    }, 3000L);
    mainHandler.postDelayed(() -> {
      if (!isFinishing() && !isDestroyed() && !userClosedDiagnostic && !pageVerifiedHealthy) {
        WebView wv = getSafeWebView();
        if (wv != null && (wv.getWidth() == 0 || wv.getHeight() == 0)) {
          wv.requestLayout();
        }
        showDiagnosticOverlay(buildDiagnosticReport(wv, lastProbeValue));
      }
    }, 6000L);
  }

  @Override
  public void onDestroy() {
    mainHandler.removeCallbacksAndMessages(null);
    super.onDestroy();
  }

  private WebView getSafeWebView() {
    return this.getBridge() != null ? this.getBridge().getWebView() : null;
  }

  private void probeWebView() {
    if (isFinishing() || isDestroyed() || userClosedDiagnostic) return;
    WebView webView = getSafeWebView();
    if (webView == null) {
      lastProbeValue = "webview_null";
      return;
    }

    final String js =
        "(function(){try{"
            + "var r=document.getElementById('root');"
            + "var b=document.body;"
            + "var t=b?(b.innerText||'').trim():'';"
            + "var splash=document.getElementById('lh-boot-splash')?'1':'0';"
            + "var err=window.__lhLastError?String(window.__lhLastError):'';"
            + "return 'OK:'+t.length+'|R:'+(r?r.innerHTML.length:-1)+'|SP:'+splash+'|S:'+document.readyState+'|U:'+location.href+'|E:'+err+'|END';"
            + "}catch(e){return 'ERR:'+String(e);}})()";

    try {
      webView.evaluateJavascript(js, value -> {
        lastProbeValue = value == null ? "callback_null" : value;
        boolean hasError = value != null
            && (value.contains("ERR:") || (value.contains("|E:") && !value.contains("|E:|END")));
        boolean stuckOnSplash = value != null && value.contains("|SP:1|");
        boolean looksEmpty = value == null
            || "null".equals(value)
            || value.contains("OK:0|")
            || value.contains("|R:0|")
            || value.contains("|R:-1|")
            || value.contains("about:blank")
            || value.contains("ERR:");

        if (!looksEmpty && !stuckOnSplash && !hasError) {
          pageVerifiedHealthy = true;
          removeDiagnosticOverlay();
        }
      });
    } catch (Exception ex) {
      lastProbeValue = "eval-ex:" + ex.getMessage();
    }
  }

  private String buildDiagnosticReport(WebView webView, String jsProbe) {
    StringBuilder sb = new StringBuilder();
    try {
      PackageInfo pkg = getPackageManager().getPackageInfo(getPackageName(), 0);
      sb.append("Versi APK: ").append(pkg.versionName).append(" (build ").append(pkg.versionCode).append(")\\n");
    } catch (Exception ignored) {
    }
    sb.append("Step onCreate: ").append(lastStep).append("\\n");
    sb.append("Perangkat: ").append(Build.MANUFACTURER).append(" ").append(Build.MODEL)
        .append(" (Android ").append(Build.VERSION.RELEASE).append(" / API ").append(Build.VERSION.SDK_INT).append(")\\n");

    try {
      if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
        PackageInfo wvPkg = WebView.getCurrentWebViewPackage();
        if (wvPkg != null) {
          sb.append("WebView: ").append(wvPkg.packageName).append(" v").append(wvPkg.versionName).append("\\n");
        }
      }
    } catch (Exception ignored) {
    }

    if (webView != null) {
      sb.append("URL Awal / Kini: ").append(initWebViewUrl).append(" -> ").append(webView.getUrl()).append("\\n");
      sb.append("Judul/Progres: ").append(webView.getTitle()).append(" / ")
          .append(webView.getProgress()).append("%\\n");
      sb.append("Ukuran: ").append(webView.getWidth()).append("x").append(webView.getHeight())
          .append(" (contentH=").append(webView.getContentHeight())
          .append(", vis=").append(webView.getVisibility()).append(")\\n");
    } else {
      sb.append("WebView: NULL\\n");
    }

    sb.append("PageEvt: start=").append(pageStartedCount)
        .append(", finish=").append(pageFinishedCount)
        .append(", last=").append(lastPageEvent).append("\\n");
    sb.append("InFlight: ").append(inFlightIntercept)
        .append(" | Stream: ").append(streamState).append("\\n");
    sb.append("Intercept: ").append(formatRecentIntercepts()).append("\\n");
    sb.append("NavErr: ").append(lastNavError).append("\\n");
    sb.append("HttpErr: ").append(lastHttpError).append("\\n");
    sb.append("SslErr: ").append(lastSslError).append("\\n");
    sb.append("RenderGone: ").append(lastRenderGone).append("\\n");

    try {
      InputStream is = getAssets().open("public/index.html");
      int bytes = is.available();
      is.close();
      sb.append("Aset index.html: ADA (~").append(bytes).append(" byte)\\n");
    } catch (Exception e) {
      sb.append("Aset index.html: TIDAK DITEMUKAN (").append(e.getMessage()).append(")\\n");
    }

    try {
      String[] assets = getAssets().list("public/assets");
      sb.append("File public/assets: ").append(assets == null ? -1 : assets.length).append("\\n");
    } catch (Exception e) {
      sb.append("List assets err: ").append(e.getMessage()).append("\\n");
    }

    sb.append("Status JS: ").append(jsProbe == null ? "null" : jsProbe).append("\\n");
    sb.append("\\nSilakan foto layar ini agar penyebab pastinya bisa langsung diperbaiki.");
    return sb.toString();
  }

  private ViewGroup getOverlayRoot() {
    ViewGroup content = findViewById(android.R.id.content);
    if (content != null) return content;
    View decor = getWindow() != null ? getWindow().getDecorView() : null;
    if (decor instanceof ViewGroup) return (ViewGroup) decor;
    return null;
  }

  private void removeDiagnosticOverlay() {
    runOnUiThread(() -> {
      ViewGroup content = getOverlayRoot();
      if (content == null) return;
      View existing = content.findViewWithTag(DIAGNOSTIC_TAG);
      if (existing != null) {
        content.removeView(existing);
      }
    });
  }

  private int dp(int value) {
    return (int) TypedValue.applyDimension(
        TypedValue.COMPLEX_UNIT_DIP, value, getResources().getDisplayMetrics());
  }

  private void showDiagnosticOverlay(String reportText) {
    runOnUiThread(() -> {
      if (isFinishing() || isDestroyed() || userClosedDiagnostic) return;
      ViewGroup content = getOverlayRoot();
      if (content == null) return;
      View existing = content.findViewWithTag(DIAGNOSTIC_TAG);
      if (existing != null) {
        content.removeView(existing);
      }

      FrameLayout backdrop = new FrameLayout(this);
      backdrop.setTag(DIAGNOSTIC_TAG);
      backdrop.setBackgroundColor(Color.parseColor("#E6022C22"));
      backdrop.setPadding(dp(16), dp(24), dp(16), dp(24));

      LinearLayout card = new LinearLayout(this);
      card.setOrientation(LinearLayout.VERTICAL);
      card.setPadding(dp(18), dp(18), dp(18), dp(18));
      GradientDrawable cardBg = new GradientDrawable();
      cardBg.setColor(Color.parseColor("#044E3B"));
      cardBg.setCornerRadius(dp(16));
      cardBg.setStroke(dp(1), Color.parseColor("#D4AF37"));
      card.setBackground(cardBg);

      TextView title = new TextView(this);
      title.setText("Luthfi Hijrah — Diagnostik Layar");
      title.setTextColor(Color.parseColor("#FEF3C7"));
      title.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
      title.setTypeface(Typeface.DEFAULT_BOLD);
      card.addView(title);

      ScrollView scroll = new ScrollView(this);
      LinearLayout.LayoutParams scrollLp = new LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT, 0, 1f);
      scrollLp.topMargin = dp(10);
      scroll.setLayoutParams(scrollLp);

      TextView body = new TextView(this);
      body.setText(reportText);
      body.setTextColor(Color.parseColor("#D1FAE5"));
      body.setTextSize(TypedValue.COMPLEX_UNIT_SP, 12);
      body.setLineSpacing(0f, 1.22f);
      scroll.addView(body);
      card.addView(scroll);

      LinearLayout btnRow = new LinearLayout(this);
      btnRow.setOrientation(LinearLayout.HORIZONTAL);
      LinearLayout.LayoutParams rowLp = new LinearLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
      rowLp.topMargin = dp(14);
      btnRow.setLayoutParams(rowLp);

      Button retryBtn = new Button(this);
      retryBtn.setText("Muat Ulang");
      retryBtn.setAllCaps(false);
      retryBtn.setTextColor(Color.parseColor("#022C22"));
      GradientDrawable retryBg = new GradientDrawable();
      retryBg.setColor(Color.parseColor("#D4AF37"));
      retryBg.setCornerRadius(dp(10));
      retryBtn.setBackground(retryBg);
      LinearLayout.LayoutParams btnLp1 = new LinearLayout.LayoutParams(0, dp(42), 1f);
      btnLp1.rightMargin = dp(6);
      retryBtn.setLayoutParams(btnLp1);
      retryBtn.setOnClickListener(v -> {
        pageVerifiedHealthy = false;
        retriedLoadOnce = false;
        lastProbeValue = "(memuat ulang...)";
        removeDiagnosticOverlay();
        WebView wv = getSafeWebView();
        if (wv != null) {
          wv.stopLoading();
          wv.loadUrl("https://localhost/");
        }
        scheduleProbes();
      });

      Button testBtn = new Button(this);
      testBtn.setText("Tes WebView");
      testBtn.setAllCaps(false);
      testBtn.setTextColor(Color.parseColor("#FEF3C7"));
      GradientDrawable testBg = new GradientDrawable();
      testBg.setColor(Color.parseColor("#065F46"));
      testBg.setCornerRadius(dp(10));
      testBg.setStroke(dp(1), Color.parseColor("#D4AF37"));
      testBtn.setBackground(testBg);
      LinearLayout.LayoutParams btnLp2 = new LinearLayout.LayoutParams(0, dp(42), 1f);
      btnLp2.rightMargin = dp(6);
      testBtn.setLayoutParams(btnLp2);
      testBtn.setOnClickListener(v -> {
        userClosedDiagnostic = true;
        removeDiagnosticOverlay();
        WebView wv = getSafeWebView();
        if (wv != null) {
          wv.stopLoading();
          String html =
              "<!doctype html><html><head><meta name='viewport' content='width=device-width,initial-scale=1'></head>"
                  + "<body style='margin:0;background:#044E3B;color:#FEF3C7;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;padding:24px;text-align:center'>"
                  + "<div style='border:1px solid #D4AF37;border-radius:16px;padding:24px;background:#022C22'>"
                  + "<h2 style='margin:0 0 8px;color:#FDE68A'>WebView Normal!</h2>"
                  + "<p style='margin:0;color:#D1FAE5;font-size:14px'>Engine Chromium berjalan baik. Kendala ada di pemuatan aset lokal https://localhost/.</p>"
                  + "</div></body></html>";
          wv.loadDataWithBaseURL("https://localhost/", html, "text/html", "UTF-8", null);
        }
      });

      Button closeBtn = new Button(this);
      closeBtn.setText("Tutup");
      closeBtn.setAllCaps(false);
      closeBtn.setTextColor(Color.parseColor("#FEF3C7"));
      GradientDrawable closeBg = new GradientDrawable();
      closeBg.setColor(Color.parseColor("#065F46"));
      closeBg.setCornerRadius(dp(10));
      closeBg.setStroke(dp(1), Color.parseColor("#6EE7B7"));
      closeBtn.setBackground(closeBg);
      LinearLayout.LayoutParams btnLp3 = new LinearLayout.LayoutParams(0, dp(42), 0.7f);
      closeBtn.setLayoutParams(btnLp3);
      closeBtn.setOnClickListener(v -> {
        userClosedDiagnostic = true;
        removeDiagnosticOverlay();
      });

      btnRow.addView(retryBtn);
      btnRow.addView(testBtn);
      btnRow.addView(closeBtn);
      card.addView(btnRow);

      FrameLayout.LayoutParams cardLp = new FrameLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER);
      backdrop.addView(card, cardLp);
      content.addView(backdrop, new FrameLayout.LayoutParams(
          ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
    });
  }
}
`;
fs.writeFileSync(mainActivityPath, mainActivitySource, 'utf8');

// 3. Patch AndroidManifest.xml with Widget receivers & daily auto-refresh receiver
const manifestPath = path.join(androidMain, 'AndroidManifest.xml');
let manifest = fs.readFileSync(manifestPath, 'utf8');

const widgetReceiversXml = `
        <receiver
            android:name="com.luthfihijrah.app.widgets.AdzanWidgetProvider"
            android:enabled="true"
            android:exported="true"
            android:label="Jadwal Adzan · Luthfi Hijrah">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <intent-filter>
                <action android:name="com.luthfihijrah.app.ACTION_REFRESH_ADZAN" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_adzan_info" />
        </receiver>

        <receiver
            android:name="com.luthfihijrah.app.widgets.CalendarWidgetProvider"
            android:enabled="true"
            android:exported="true"
            android:label="Kalender Hijriyah · Luthfi Hijrah">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_calendar_info" />
        </receiver>

        <receiver
            android:name="com.luthfihijrah.app.widgets.DailyVerseWidgetProvider"
            android:enabled="true"
            android:exported="true"
            android:label="Ayat / Hadits / Doa Harian">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <intent-filter>
                <action android:name="com.luthfihijrah.app.ACTION_SHUFFLE_DAILY" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_daily_verse_info" />
        </receiver>

        <receiver
            android:name="com.luthfihijrah.app.widgets.QiblaWidgetProvider"
            android:enabled="true"
            android:exported="true"
            android:label="Arah Kiblat · Luthfi Hijrah">
            <intent-filter>
                <action android:name="android.appwidget.action.APPWIDGET_UPDATE" />
            </intent-filter>
            <meta-data
                android:name="android.appwidget.provider"
                android:resource="@xml/widget_qibla_info" />
        </receiver>

        <receiver
            android:name="com.luthfihijrah.app.widgets.WidgetRefreshReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="com.luthfihijrah.app.ACTION_DAILY_WIDGET_UPDATE" />
                <action android:name="android.intent.action.DATE_CHANGED" />
                <action android:name="android.intent.action.TIME_SET" />
                <action android:name="android.intent.action.TIMEZONE_CHANGED" />
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>
`;

// 3. Patch AndroidManifest.xml with security hardening + Widget receivers
if (manifest.includes('android:allowBackup="true"')) {
  manifest = manifest.replace('android:allowBackup="true"', 'android:allowBackup="false"');
}

const appSecurityAttrs = [
  { key: 'android:usesCleartextTraffic', value: 'false' },
  { key: 'android:networkSecurityConfig', value: '@xml/network_security_config' },
  { key: 'android:dataExtractionRules', value: '@xml/data_extraction_rules' },
  { key: 'android:fullBackupContent', value: '@xml/backup_rules' },
];
for (const attr of appSecurityAttrs) {
  if (!manifest.includes(attr.key)) {
    manifest = manifest.replace(
      '<application',
      `<application\n        ${attr.key}="${attr.value}"`,
    );
  }
}

if (!manifest.includes('AdzanWidgetProvider')) {
  if (!manifest.includes('</application>')) {
    console.error('Could not find </application> in AndroidManifest.xml');
    process.exit(1);
  }
  manifest = manifest.replace('</application>', `${widgetReceiversXml}\n    </application>`);
}

fs.writeFileSync(manifestPath, manifest, 'utf8');

const verifyManifest = fs.readFileSync(manifestPath, 'utf8');
if (!verifyManifest.includes('AdzanWidgetProvider') || !verifyManifest.includes('QiblaWidgetProvider')) {
  console.error('Widget receiver verification failed in AndroidManifest.xml');
  process.exit(1);
}

// 4. Patch android/app/build.gradle for null-safe versioning, release signing & R8 code shrinking
const appGradlePath = path.join(root, 'android', 'app', 'build.gradle');
if (fs.existsSync(appGradlePath)) {
  let gradle = fs.readFileSync(appGradlePath, 'utf8');
  if (!gradle.includes('LH_RELEASE_SIGNING')) {
    const versionHelpers = `// LH_RELEASE_SIGNING
def lhVersionCodeRaw = (project.findProperty("LH_VERSION_CODE") ?: System.getenv("APP_VERSION_CODE") ?: "1").toString().trim()
def lhVersionCode = lhVersionCodeRaw.isInteger() ? lhVersionCodeRaw.toInteger() : 1
def lhVersionName = (project.findProperty("LH_VERSION_NAME") ?: System.getenv("APP_VERSION_NAME") ?: "1.0.0").toString().trim()
def lhKsPath = (project.findProperty("LH_KEYSTORE_PATH") ?: System.getenv("ANDROID_KEYSTORE_PATH") ?: "").toString().trim()
def lhKsPass = (project.findProperty("LH_KEYSTORE_PASSWORD") ?: System.getenv("ANDROID_KEYSTORE_PASSWORD") ?: "").toString()
def lhKeyAlias = (project.findProperty("LH_KEY_ALIAS") ?: System.getenv("ANDROID_KEY_ALIAS") ?: "").toString().trim()
def lhKeyPass = (project.findProperty("LH_KEY_PASSWORD") ?: System.getenv("ANDROID_KEY_PASSWORD") ?: lhKsPass).toString()
def lhKsFile = lhKsPath ? file(lhKsPath) : null
boolean lhHasReleaseSigning = (lhKsFile != null && lhKsFile.exists() && !lhKsPass.isEmpty() && !lhKeyAlias.isEmpty() && !lhKeyPass.isEmpty())

android {`;

    if (!/\bandroid\s*\{/.test(gradle)) {
      console.error('Could not find android { block in android/app/build.gradle');
      process.exit(1);
    }
    gradle = gradle.replace(/\bandroid\s*\{/, versionHelpers);

    gradle = gradle.replace(
      /versionCode\s+\d+/,
      'versionCode lhVersionCode',
    );
    gradle = gradle.replace(
      /versionName\s+"[^"]+"/,
      'versionName lhVersionName',
    );

    const releaseSigningAndBuildTypes = `signingConfigs {
        if (lhHasReleaseSigning) {
            release {
                storeFile lhKsFile
                storePassword lhKsPass
                keyAlias lhKeyAlias
                keyPassword lhKeyPass
            }
        }
    }
    buildTypes {
        release {
            if (lhHasReleaseSigning) {
                signingConfig signingConfigs.release
            }
            minifyEnabled false
            shrinkResources false
            proguardFiles getDefaultProguardFile('proguard-android-optimize.txt'), 'proguard-rules.pro'
        }
    }`;
    const buildTypesRe = /buildTypes\s*\{\s*release\s*\{[\s\S]*?proguardFiles[^\n]*\n\s*\}\s*\}/;
    if (!buildTypesRe.test(gradle)) {
      console.error('Could not match buildTypes.release block in android/app/build.gradle');
      process.exit(1);
    }
    gradle = gradle.replace(buildTypesRe, releaseSigningAndBuildTypes);
    fs.writeFileSync(appGradlePath, gradle, 'utf8');
  }
  const verifyGradle = fs.readFileSync(appGradlePath, 'utf8');
  if (
    !verifyGradle.includes('LH_RELEASE_SIGNING') ||
    !verifyGradle.includes('lhHasReleaseSigning') ||
    !verifyGradle.includes('signingConfigs.release') ||
    !verifyGradle.includes('minifyEnabled false') ||
    !verifyGradle.includes('shrinkResources false')
  ) {
    console.error('Gradle release signing verification failed in android/app/build.gradle');
    process.exit(1);
  }
}

console.log('Injected 4 native widgets, brand icons, splash, manifest hardening, ProGuard rules & release signing config.');
