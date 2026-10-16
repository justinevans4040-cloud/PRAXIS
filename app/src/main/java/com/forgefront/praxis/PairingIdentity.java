package com.forgefront.praxis;

import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import java.nio.charset.StandardCharsets;
import java.security.KeyPair;
import java.security.KeyPairGenerator;
import java.security.KeyStore;
import java.security.MessageDigest;
import java.security.PrivateKey;
import java.security.PublicKey;
import java.security.Signature;
import java.security.spec.ECGenParameterSpec;
import java.util.Locale;

public final class PairingIdentity {
    private static final String ALIAS = "praxis_gateway_identity_v1";
    private static final char[] HEX = "0123456789abcdef".toCharArray();

    private synchronized KeyPair getOrCreateKeyPair() throws Exception {
        KeyStore store = KeyStore.getInstance("AndroidKeyStore");
        store.load(null);
        if (store.containsAlias(ALIAS)) {
            PrivateKey privateKey = (PrivateKey) store.getKey(ALIAS, null);
            PublicKey publicKey = store.getCertificate(ALIAS).getPublicKey();
            return new KeyPair(publicKey, privateKey);
        }
        KeyPairGenerator generator = KeyPairGenerator.getInstance(
                KeyProperties.KEY_ALGORITHM_EC, "AndroidKeyStore");
        KeyGenParameterSpec spec = new KeyGenParameterSpec.Builder(
                ALIAS, KeyProperties.PURPOSE_SIGN | KeyProperties.PURPOSE_VERIFY)
                .setAlgorithmParameterSpec(new ECGenParameterSpec("secp256r1"))
                .setDigests(KeyProperties.DIGEST_SHA256)
                .setUserAuthenticationRequired(false)
                .build();
        generator.initialize(spec);
        return generator.generateKeyPair();
    }

    private static String sha256Hex(byte[] input) throws Exception {
        byte[] bytes = MessageDigest.getInstance("SHA-256").digest(input);
        char[] hex = new char[bytes.length * 2];
        for (int i = 0; i < bytes.length; i++) {
            hex[2*i] = HEX[(bytes[i] >>> 4) & 15];
            hex[2*i+1] = HEX[bytes[i] & 15];
        }
        return new String(hex);
    }

    public String getDeviceId() throws Exception {
        return "s24-" + sha256Hex(getOrCreateKeyPair().getPublic().getEncoded()).substring(0,24);
    }

    public String getPublicKeyPem() throws Exception {
        String body = Base64.encodeToString(
                getOrCreateKeyPair().getPublic().getEncoded(), Base64.NO_WRAP);
        return "-----BEGIN PUBLIC KEY-----\n" + body + "\n-----END PUBLIC KEY-----\n";
    }

    public String signCanonicalRequest(
            String method, String path, String body, long timestamp, String nonce) throws Exception {
        String canonical = "PRAXIS-V1\n" + method.toUpperCase(Locale.ROOT)
                + "\n" + path + "\n" + sha256Hex(body.getBytes(StandardCharsets.UTF_8))
                + "\n" + timestamp + "\n" + nonce;
        Signature signature = Signature.getInstance("SHA256withECDSA");
        signature.initSign(getOrCreateKeyPair().getPrivate());
        signature.update(canonical.getBytes(StandardCharsets.UTF_8));
        return Base64.encodeToString(signature.sign(), Base64.NO_WRAP);
    }
}
