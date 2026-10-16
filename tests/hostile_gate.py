import pathlib, re, unittest, subprocess, os

ROOT = pathlib.Path(__file__).resolve().parent.parent
MANIFEST = ROOT / "app/src/main/AndroidManifest.xml"
JAVA = ROOT / "app/src/main/java/com/jarvis/recovery/MainActivity.java"
HTML = ROOT / "app/src/main/assets/index.html"
BUILD = ROOT / "build.ps1"

class HostileGate(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.m = MANIFEST.read_text(encoding='utf-8-sig')
        cls.j = JAVA.read_text(encoding='utf-8-sig')
        cls.h = HTML.read_text(encoding='utf-8-sig')
        cls.b = BUILD.read_text(encoding='utf-8-sig')

    def test_recovery_does_not_overwrite_original_package(self):
        self.assertRegex(self.m, r'package="com\.jarvis\.recovery"')
        self.assertIn('JARVIS Recovery', (ROOT/'app/src/main/res/values/strings.xml').read_text(encoding='utf-8-sig'))

    def test_offline_software_does_not_demand_internet(self):
        self.assertNotIn('android.permission.INTERNET', self.m)
        self.assertIn('android:usesCleartextTraffic="false"', self.m)
        self.assertIn('default-src \'none\'', self.h)

    def test_no_remote_webview_resources(self):
        for token in ('shouldInterceptRequest(', 'WebResourceResponse', 'setAllowFileAccess(false)',
                      'setAllowContentAccess(false)', 'setAllowUniversalAccessFromFileURLs(false)',
                      'setJavaScriptCanOpenWindowsAutomatically(false)', 'setSupportMultipleWindows(false)'):
            with self.subTest(token=token): self.assertIn(token, self.j)
        self.assertRegex(self.j, r'shouldOverrideUrlLoading\(')

    def test_display_safe_on_android_16(self):
        self.assertIn('setOnApplyWindowInsetsListener', self.j)
        self.assertIn('getInsets(', self.j)

    def test_renderer_failure_is_handled(self):
        self.assertIn('onRenderProcessGone(', self.j)
        self.assertIn('onDestroy()', self.j)

    def test_microphone_never_falls_back_to_network_recognizer(self):
        self.assertNotIn('SpeechRecognizer.createSpeechRecognizer(this);', self.j)
        self.assertIn('SpeechRecognizer.createOnDeviceSpeechRecognizer(this)', self.j)
        self.assertIn('isOnDeviceRecognitionAvailable', self.j)

    def test_tts_service_package_visibility(self):
        self.assertIn('android.intent.action.TTS_SERVICE', self.m)

    def test_restricted_bridge_and_mic(self):
        self.assertIn('RECORD_AUDIO', self.m)
        self.assertIn('requestPermissions(', self.j)
        self.assertIn('SpeechRecognizer', self.j)
        self.assertNotIn('setAllowFileAccess(true)', self.j)
        self.assertNotIn('allowBackup="true"', self.m)
        self.assertIn('window.JARVIS', self.j)
        self.assertIn('textContent=text', self.h)

    def test_signing_key_not_trivial_or_shipped(self):
        self.assertNotIn('-storepass android', self.b)
        self.assertNotIn('--ks-pass pass:android', self.b)
        self.assertIn('ConvertFrom-SecureString', self.b)
        self.assertIn('ConvertTo-SecureString', self.b)
        self.assertIn('JARVIS-Recovery-S24-v0.2.0.apk', self.b)
        self.assertNotIn('JARVIS-Recovery-S24-v0.1.0.apk', self.b)

    def test_ui_has_no_fake_ai(self):
        self.assertIn('not connected', self.h.lower())
        self.assertNotIn('api.openai.com', self.h)
        self.assertNotIn('innerHTML=', self.h)
        self.assertIn('localStorage', self.h)

if __name__ == '__main__': unittest.main(verbosity=2)
