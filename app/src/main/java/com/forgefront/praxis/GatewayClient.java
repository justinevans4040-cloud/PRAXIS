package com.forgefront.praxis;

import android.content.Context;
import android.content.SharedPreferences;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.net.ssl.HttpsURLConnection;

public final class GatewayClient {
    private static final String BASE = "https://ichabodcrane.tail988b17.ts.net:8447";
    private static final int MAX_RESPONSE_BYTES = 262144;
    private final PairingIdentity identity = new PairingIdentity();
    private final ExecutorService executor = Executors.newSingleThreadExecutor();
    private final SharedPreferences preferences;
    public interface Callback { void onResult(String message); }

    public GatewayClient(Context context) {
        preferences = context.getSharedPreferences("praxis_gateway", Context.MODE_PRIVATE);
    }
    private static JSONObject error(String code) {
        JSONObject result = new JSONObject();
        try {
            result.put("ok", false);
            result.put("error", new JSONObject().put("code", code).put("message", code.replace('_', ' ')));
        } catch (Exception ignored) {}
        return result;
    }
    private static String wrapped(String operation, JSONObject response) {
        JSONObject result = new JSONObject();
        try { result.put("operation", operation); result.put("response", response); }
        catch (Exception ignored) {}
        return result.toString();
    }
    private void work(String operation, NetworkOperation action, Callback callback) {
        executor.execute(() -> {
            JSONObject value;
            try { value = action.perform(); }
            catch (Exception e) { value = error("NETWORK_UNAVAILABLE"); }
            callback.onResult(wrapped(operation, value));
        });
    }
    private interface NetworkOperation { JSONObject perform() throws Exception; }

    private static JSONObject readJson(InputStream stream) throws Exception {
        if (stream == null) throw new IllegalStateException("EMPTY_RESPONSE");
        try (InputStream input = stream; ByteArrayOutputStream bytes = new ByteArrayOutputStream()) {
            byte[] buffer = new byte[4096];
            int length;
            while ((length = input.read(buffer)) != -1) {
                if (bytes.size() + length > MAX_RESPONSE_BYTES) throw new IllegalStateException("RESPONSE_TOO_LARGE");
                bytes.write(buffer, 0, length);
            }
            return new JSONObject(new String(bytes.toByteArray(), StandardCharsets.UTF_8));
        }
    }
    private JSONObject request(String method, String path, String body, boolean signed) throws Exception {
        if (!path.startsWith("/v1/") || path.contains("?") || path.contains(".."))
            throw new IllegalArgumentException("INVALID_PATH");
        HttpsURLConnection connection = (HttpsURLConnection) new URL(BASE + path).openConnection();
        connection.setConnectTimeout(8000);
        connection.setReadTimeout(20000);
        connection.setInstanceFollowRedirects(false);
        connection.setRequestMethod(method);
        connection.setRequestProperty("Accept", "application/json");
        if (signed) {
            long time = System.currentTimeMillis();
            String nonce = UUID.randomUUID().toString().replace("-", "");
            connection.setRequestProperty("X-Praxis-Device", identity.getDeviceId());
            connection.setRequestProperty("X-Praxis-Timestamp", String.valueOf(time));
            connection.setRequestProperty("X-Praxis-Nonce", nonce);
            connection.setRequestProperty("X-Praxis-Signature",
                    identity.signCanonicalRequest(method, path, body, time, nonce));
        }
        try {
            if ("POST".equals(method)) {
                byte[] payload = body.getBytes(StandardCharsets.UTF_8);
                if (payload.length > 8192) throw new IllegalArgumentException("REQUEST_TOO_LARGE");
                connection.setDoOutput(true);
                connection.setRequestProperty("Content-Type", "application/json");
                connection.setFixedLengthStreamingMode(payload.length);
                try (OutputStream out = connection.getOutputStream()) { out.write(payload); }
            }
            int status = connection.getResponseCode();
            if (status >= 300 && status < 400) return error("UNEXPECTED_REDIRECT");
            return readJson(status >= 400 ? connection.getErrorStream() : connection.getInputStream());
        } finally { connection.disconnect(); }
    }
    public void pair(Callback callback) {
        work("pair", () -> {
            JSONObject payload = new JSONObject();
            payload.put("deviceId", identity.getDeviceId());
            payload.put("deviceLabel", "PRAXIS Android");
            payload.put("publicKey", identity.getPublicKeyPem());
            JSONObject result = request("POST", "/v1/pair/request", payload.toString(), false);
            if (result.optBoolean("ok")) {
                String challenge = result.optJSONObject("data").optString("challengeId");
                if (challenge.matches("[a-f0-9]{40}"))
                    preferences.edit().putString("pending_challenge", challenge).apply();
            }
            return result;
        }, callback);
    }
    public void pairStatus(Callback callback) {
        work("pair_status", () -> {
            String challenge = preferences.getString("pending_challenge", "");
            if (!challenge.matches("[a-f0-9]{40}")) return error("PAIRING_NOT_STARTED");
            return request("GET", "/v1/pair/status/" + challenge, "", false);
        }, callback);
    }
    public void capabilities(Callback callback) {
        work("capabilities", () -> request("POST", "/v1/capabilities", "{}", true), callback);
    }
    public void agents(Callback callback) {
        work("agents", () -> request("GET", "/v1/agents", "", true), callback);
    }
    public void chat(String message, String selectedAgent, Callback callback) {
        if (message == null || message.isEmpty() ||
                message.getBytes(StandardCharsets.UTF_8).length > 2048) {
            callback.onResult(wrapped("chat", error("INVALID_MESSAGE")));
            return;
        }
        work("chat", () -> {
            JSONObject payload = new JSONObject().put("message", message);
            if (selectedAgent != null && !selectedAgent.trim().isEmpty())
                payload.put("selected_agent", selectedAgent.trim());
            return request("POST", "/v1/chat", payload.toString(), true);
        }, callback);
    }
    public void shutdown() { executor.shutdownNow(); }
}
