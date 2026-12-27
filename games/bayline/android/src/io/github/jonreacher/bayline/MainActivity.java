package io.github.jonreacher.bayline;

import android.app.Activity;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.OnBackInvokedDispatcher;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.util.Collections;

/**
 * Single local document, stable storage origin and no Android permissions.
 * No network, file URLs, native Javascript interfaces or external navigation.
 */
public final class MainActivity extends Activity {
    private static final String ENTRY = "https://bayline.invalid/index.html";
    private WebView view;
    private FrameLayout root;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        root = new FrameLayout(this);
        root.setBackgroundColor(Color.rgb(25,44,59));
        setContentView(root);
        if (Build.VERSION.SDK_INT >= 28) {
            WindowManager.LayoutParams lp = getWindow().getAttributes();
            lp.layoutInDisplayCutoutMode = WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
            getWindow().setAttributes(lp);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.view.DisplayCutout notch = insets.getDisplayCutout();
                if (notch == null) v.setPadding(0,0,0,0);
                else v.setPadding(notch.getSafeInsetLeft(), notch.getSafeInsetTop(),
                        notch.getSafeInsetRight(), notch.getSafeInsetBottom());
                return insets;
            });
        }
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::goBack);
        }
        immersive();
        createWebView();
    }

    @SuppressWarnings("deprecation")
    private void immersive() {
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars != null) {
                bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                bars.hide(WindowInsets.Type.systemBars());
            }
        } else {
            getWindow().getDecorView().setSystemUiVisibility(
                    View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_FULLSCREEN |
                    View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_STABLE |
                    View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION);
        }
    }

    @SuppressWarnings("SetJavaScriptEnabled")
    private void createWebView() {
        view = new WebView(this);
        root.addView(view, new FrameLayout.LayoutParams(
                FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        view.setBackgroundColor(Color.rgb(250,249,244));
        view.setOverScrollMode(View.OVER_SCROLL_NEVER);
        view.setHorizontalScrollBarEnabled(false);
        view.setVerticalScrollBarEnabled(false);
        WebSettings settings = view.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setSupportZoom(false);
        settings.setTextZoom(100);
        settings.setGeolocationEnabled(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        view.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView browser, WebResourceRequest req) {
                if (ENTRY.equals(req.getUrl().toString()) && req.isForMainFrame()) {
                    try {
                        return new WebResourceResponse("text/html", "utf-8", 200, "OK",
                                Collections.singletonMap("Cache-Control", "no-store"),
                                getAssets().open("index.html"));
                    } catch (IOException ignored) {
                        // Fall through to the local error response.
                    }
                }
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found",
                        Collections.emptyMap(), new ByteArrayInputStream(new byte[0]));
            }
            @Override
            public boolean shouldOverrideUrlLoading(WebView browser, WebResourceRequest request) {
                return true;
            }
            @Override
            public boolean onRenderProcessGone(WebView browser, RenderProcessGoneDetail detail) {
                root.removeView(browser);
                browser.destroy();
                if (view == browser) view = null;
                if (!isFinishing() && !isDestroyed()) {
                    if (detail.didCrash()) finish();
                    else root.post(() -> {
                        if (!isFinishing() && !isDestroyed()) createWebView();
                    });
                }
                return true;
            }
        });
        view.loadUrl(ENTRY);
    }

    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (focused) immersive();
    }

    private void goBack() {
        if (view == null) { finish(); return; }
        view.evaluateJavascript("window.baylineBack && window.baylineBack()", result -> {
            if (!"true".equals(result)) moveTaskToBack(true);
        });
    }

    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() { goBack(); }

    @Override protected void onPause() {
        if (view != null) {
            view.evaluateJavascript("window.baylineSuspend && window.baylineSuspend()", null);
            view.onPause();
        }
        super.onPause();
    }

    @Override protected void onResume() {
        super.onResume();
        if (view != null) view.onResume();
    }

    @Override protected void onDestroy() {
        if (view != null) {
            root.removeView(view);
            view.destroy();
            view = null;
        }
        super.onDestroy();
    }
}
