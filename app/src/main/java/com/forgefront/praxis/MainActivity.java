package com.forgefront.praxis;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.SearchManager;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.graphics.Color;
import android.os.BatteryManager;
import android.os.Build;
import android.os.Bundle;
import android.provider.AlarmClock;
import android.provider.Settings;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.webkit.WebResourceResponse;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.CookieManager;
import android.view.WindowInsets;
import android.widget.TextView;
import java.io.ByteArrayInputStream;
import android.webkit.WebResourceRequest;
import android.net.Uri;
import android.util.Log;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Locale;

public final class MainActivity extends Activity implements RecognitionListener, TextToSpeech.OnInitListener {
    private static final int MIC_REQUEST = 310;
    private WebView web;
    private GatewayClient gatewayClient;
    private SpeechRecognizer recognizer;
    private TextToSpeech speech;
    private boolean speechReady = false;
    private boolean isListening = false;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        getWindow().setStatusBarColor(Color.rgb(2, 12, 24));
        getWindow().setNavigationBarColor(Color.rgb(2, 12, 24));
        web = new WebView(this);
        gatewayClient = new GatewayClient(this);
        // API 35+ draws underneath status/navigation bars; keep controls touchable.
        web.setOnApplyWindowInsetsListener((view, insets) -> {
            int left, top, right, bottom;
            if (Build.VERSION.SDK_INT >= 30) {
                android.graphics.Insets safe = insets.getInsets(
                        WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
                left = safe.left; top = safe.top; right = safe.right; bottom = safe.bottom;
            } else {
                left = insets.getSystemWindowInsetLeft();
                top = insets.getSystemWindowInsetTop();
                right = insets.getSystemWindowInsetRight();
                bottom = insets.getSystemWindowInsetBottom();
            }
            view.setPadding(left, top, right, bottom);
            return insets;
        });
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setJavaScriptCanOpenWindowsAutomatically(false);
        settings.setSupportMultipleWindows(false);
        settings.setSaveFormData(false);
        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(false);
        cookies.setAcceptThirdPartyCookies(web, false);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setAllowFileAccessFromFileURLs(false);
        settings.setAllowUniversalAccessFromFileURLs(false);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_NEVER_ALLOW);
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true; // Never navigate the privileged local WebView.
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                // Main document is injected from packaged assets. Deny all subresources.
                return new WebResourceResponse("text/plain", "UTF-8",
                        new ByteArrayInputStream(new byte[0]));
            }
            @Override public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
                // WebView renderer crash/OOM must not terminate the entire Android process.
                if (web == view) {
                    web.removeJavascriptInterface("Native");
                    web = null;
                }
                view.destroy();
                if (recognizer != null && isListening) {
                    recognizer.cancel(); isListening = false;
                }
                TextView fallback = new TextView(MainActivity.this);
                fallback.setText("PRAXIS display was interrupted. Close and reopen PRAXIS to recover.");
                fallback.setTextColor(Color.WHITE);
                fallback.setBackgroundColor(Color.rgb(3,16,29));
                fallback.setTextSize(18);
                fallback.setPadding(36,90,36,36);
                setContentView(fallback);
                Log.e("PRAXIS", "WebView renderer failed; safe fallback visible");
                return true;
            }
        });
        web.addJavascriptInterface(new NativeBridge(), "Native");
        setContentView(web);
        speech = new TextToSpeech(this, this);
        try {
            InputStream input = getAssets().open("index.html");
            ByteArrayOutputStream output = new ByteArrayOutputStream();
            byte[] buffer = new byte[8192];
            int count;
            while ((count = input.read(buffer)) != -1) output.write(buffer, 0, count);
            input.close();
            String html = new String(output.toByteArray(), StandardCharsets.UTF_8);
            web.loadDataWithBaseURL("https://appassets.androidplatform.net/", html, "text/html", "UTF-8", null);
        } catch (Exception e) {
            web.loadData("<h2>PRAXIS app asset unavailable</h2>", "text/html", "UTF-8");
            Log.e("PRAXIS", "Bundled asset missing", e);
        }
    }

    private void send(String method, String text) {
        if (!("onListening".equals(method) || "onProcessing".equals(method) ||
                "onVoiceError".equals(method) || "onHeard".equals(method) ||
                "onNativeAction".equals(method) || "onGatewayResult".equals(method))) return;
        String safe = JSONObject.quote(text == null ? "" : text);
        runOnUiThread(() -> {
            if (web != null) web.evaluateJavascript(
                    "window.PRAXIS && window.PRAXIS." + method + "(" + safe + ");", null);
        });
    }

    private void beginSpeech() {
        if (isListening) return;
        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, MIC_REQUEST);
            return;
        }
        if (Build.VERSION.SDK_INT < 31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(this)) {
            send("onVoiceError", "On-device speech recognition is unavailable. You can still type commands.");
            return;
        }
        try {
            if (recognizer == null) {
                // Never silently route microphone audio to an internet-capable speech service.
                recognizer = SpeechRecognizer.createOnDeviceSpeechRecognizer(this);
                recognizer.setRecognitionListener(this);
            }
            Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
            intent.putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.US.toLanguageTag());
            intent.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, false);
            intent.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 1);
            isListening = true;
            recognizer.startListening(intent);
            send("onListening", "");
        } catch (Exception e) {
            isListening = false;
            send("onVoiceError", "Unable to start speech recognition: " + e.getMessage());
        }
    }

    @Override public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grants) {
        super.onRequestPermissionsResult(requestCode, permissions, grants);
        if (requestCode == MIC_REQUEST) {
            if (grants.length > 0 && grants[0] == PackageManager.PERMISSION_GRANTED) beginSpeech();
            else send("onVoiceError", "Microphone permission was denied");
        }
    }

    @Override public void onInit(int status) {
        speechReady = status == TextToSpeech.SUCCESS;
        if (speechReady && speech != null) speech.setLanguage(Locale.US);
    }
    @Override public void onReadyForSpeech(Bundle params) { send("onListening", ""); }
    @Override public void onBeginningOfSpeech() {}
    @Override public void onRmsChanged(float rmsdB) {}
    @Override public void onBufferReceived(byte[] buffer) {}
    @Override public void onEndOfSpeech() { send("onProcessing", ""); }
    @Override public void onPartialResults(Bundle partial) {}
    @Override public void onEvent(int eventType, Bundle params) {}
    @Override public void onError(int error) {
        isListening = false;
        send("onVoiceError", "Recognition error " + error + ". Tap the microphone to retry.");
    }
    @Override public void onResults(Bundle results) {
        isListening = false;
        ArrayList<String> words = results == null ? null :
                results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (words == null || words.size() == 0) send("onVoiceError", "No speech detected");
        else send("onHeard", words.get(0));
    }

    public final class NativeBridge {
        @JavascriptInterface public void listen() { runOnUiThread(() -> beginSpeech()); }
        @JavascriptInterface public void gatewayPair() {
            gatewayClient.pair(value -> send("onGatewayResult", value));
        }
        @JavascriptInterface public void gatewayPairStatus() {
            gatewayClient.pairStatus(value -> send("onGatewayResult", value));
        }
        @JavascriptInterface public void gatewayCapabilities() {
            gatewayClient.capabilities(value -> send("onGatewayResult", value));
        }
        @JavascriptInterface public void gatewayAgents() {
            gatewayClient.agents(value -> send("onGatewayResult", value));
        }
        @JavascriptInterface public void gatewayChat(String message, String agentId) {
            gatewayClient.chat(message, agentId, value -> send("onGatewayResult", value));
        }
        @JavascriptInterface public void speak(String text) {
            runOnUiThread(() -> {
                if (speechReady && text != null && speech != null) {
                    speech.speak(text.substring(0, Math.min(420, text.length())),
                            TextToSpeech.QUEUE_FLUSH, null, "praxis-spoken-reply");
                }
            });
        }
        @JavascriptInterface public String deviceInfo() {
            try {
                JSONObject info = new JSONObject();
                BatteryManager battery = (BatteryManager)getSystemService(BATTERY_SERVICE);
                info.put("battery", battery == null ? -1 :
                        battery.getIntProperty(BatteryManager.BATTERY_PROPERTY_CAPACITY));
                info.put("model", Build.MODEL);
                info.put("android", Build.VERSION.RELEASE);
                info.put("recognition", SpeechRecognizer.isRecognitionAvailable(MainActivity.this));
                return info.toString();
            } catch (Exception e) { return "{}"; }
        }
        @JavascriptInterface public void shareText(String text) {
            if (text == null || text.length() > 65000) return;
            runOnUiThread(() -> {
                try {
                    Intent share = new Intent(Intent.ACTION_SEND);
                    share.setType("text/plain");
                    share.putExtra(Intent.EXTRA_TEXT, text);
                    startActivity(Intent.createChooser(share, "Share PRAXIS notes"));
                    send("onNativeAction", "Android sharing opened for local notes.");
                } catch (Exception e) { send("onVoiceError", "Android sharing is unavailable."); }
            });
        }
        @JavascriptInterface public void openSettings() {
            runOnUiThread(() -> {
                try { startActivity(new Intent(Settings.ACTION_SETTINGS)); send("onNativeAction", "Device settings opened."); }
                catch (Exception e) { send("onVoiceError", "Settings cannot be opened"); }
            });
        }
        @JavascriptInterface public void setTimer(int seconds) {
            if (seconds < 1 || seconds > 86400) {
                send("onVoiceError", "Timer must be between 1 second and 24 hours");
                return;
            }
            runOnUiThread(() -> {
                try {
                    Intent i = new Intent(AlarmClock.ACTION_SET_TIMER);
                    i.putExtra(AlarmClock.EXTRA_LENGTH, seconds);
                    i.putExtra(AlarmClock.EXTRA_MESSAGE, "PRAXIS timer");
                    i.putExtra(AlarmClock.EXTRA_SKIP_UI, false);
                    startActivity(i);
                    send("onNativeAction", "Android timer app opened. Confirm the timer there.");
                } catch (Exception e) { send("onVoiceError", "No timer app is available"); }
            });
        }
        @JavascriptInterface public void searchWeb(String query) {
            if (query == null || query.trim().isEmpty() || query.length() > 200) return;
            runOnUiThread(() -> {
                try {
                    Uri uri = Uri.parse("https://www.google.com/search").buildUpon().appendQueryParameter("q", query).build();
                    startActivity(new Intent(Intent.ACTION_VIEW, uri));
                    send("onNativeAction", "Browser opened for your search.");
                } catch (Exception e) { send("onVoiceError", "No browser is available"); }
            });
        }
    }

    @Override protected void onPause() {
        super.onPause();
        if (recognizer != null && isListening) {
            recognizer.cancel(); isListening = false;
            send("onVoiceError", "Voice listening stopped when app moved to the background");
        }
    }
    @Override protected void onDestroy() {
        if (recognizer != null) { recognizer.destroy(); recognizer = null; }
        if (speech != null) { speech.stop(); speech.shutdown(); speech = null; }
        if (gatewayClient != null) { gatewayClient.shutdown(); gatewayClient = null; }
        if (web != null) { web.removeJavascriptInterface("Native"); web.destroy(); web = null; }
        super.onDestroy();
    }
}
