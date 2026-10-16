import pathlib, re, unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
JAVA = ROOT / "app/src/main/java/com/jarvis/recovery/MainActivity.java"
HTML = ROOT / "app/src/main/assets/index.html"
MANIFEST = ROOT / "app/src/main/AndroidManifest.xml"

class ReconstructionChecks(unittest.TestCase):
    def test_app_identity(self):
        text = MANIFEST.read_text(encoding="utf-8")
        self.assertIn("com.jarvis.recovery", text)
        self.assertIn("android.permission.RECORD_AUDIO", text)
    def test_android_native_voice(self):
        text = JAVA.read_text(encoding="utf-8")
        for token in ["SpeechRecognizer", "RecognitionListener", "TextToSpeech", "destroy()", "addJavascriptInterface"]:
            self.assertIn(token, text)
    def test_no_fake_backend(self):
        text = HTML.read_text(encoding="utf-8")
        self.assertIn("not connected", text.lower())
        self.assertIn("native", text.lower())
        self.assertNotIn("api.openai.com", text.lower())
    def test_bundled_ui_no_external_scripts(self):
        text = HTML.read_text(encoding="utf-8")
        self.assertIn("JARVIS", text)
        self.assertIn("<style>", text)
        self.assertIn("<script>", text)
        self.assertNotRegex(text, r'<script\s+src=')
        self.assertNotRegex(text, r'<link\s+[^>]*href=[\"\']https?://')
    def test_commands(self):
        text = HTML.read_text(encoding="utf-8")
        for token in ["save note", "show notes", "set timer", "open settings", "battery", "search for"]:
            self.assertIn(token, text.lower())

    def test_launcher_resources(self):
        manifest = MANIFEST.read_text(encoding="utf-8")
        self.assertIn("@string/app_name", manifest)
        self.assertIn("@drawable/ic_jarvis", manifest)
        self.assertTrue((ROOT / "app/src/main/res/values/strings.xml").is_file())
        self.assertTrue((ROOT / "app/src/main/res/drawable/ic_jarvis.xml").is_file())

if __name__ == "__main__": unittest.main(verbosity=2)


