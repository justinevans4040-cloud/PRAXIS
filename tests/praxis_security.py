from pathlib import Path
import unittest,re
ROOT=Path(__file__).resolve().parent.parent
class PraxisSecurity(unittest.TestCase):
 @classmethod
 def setUpClass(cls):
  cls.h=(ROOT/'app/src/main/assets/index.html').read_text(encoding='utf-8-sig')
  cls.j=(ROOT/'app/src/main/java/com/forgefront/praxis/MainActivity.java').read_text(encoding='utf-8-sig')
  cls.m=(ROOT/'app/src/main/AndroidManifest.xml').read_text(encoding='utf-8-sig')
  cls.b=(ROOT/'build.ps1').read_text(encoding='utf-8-sig')
 def test_https_access_without_cleartext(self):
  self.assertIn('android.permission.INTERNET',self.m)
  self.assertIn('android:usesCleartextTraffic="false"',self.m)
  self.assertIn('HttpsURLConnection',(ROOT/'app/src/main/java/com/forgefront/praxis/GatewayClient.java').read_text(encoding='utf-8-sig'))
 def test_backup_disabled(self):self.assertIn('android:allowBackup="false"',self.m)
 def test_webview_remote_access_denied(self):
  for x in ('setAllowFileAccess(false)','setAllowContentAccess(false)','setSupportMultipleWindows(false)','shouldInterceptRequest','shouldOverrideUrlLoading'):
   self.assertIn(x,self.j)
 def test_speech_is_on_device_only(self):
  self.assertIn('createOnDeviceSpeechRecognizer',self.j)
  self.assertNotIn('createSpeechRecognizer(this)',self.j)
  self.assertIn('Manifest.permission.RECORD_AUDIO',self.j)
 def test_no_microphone_background_service(self):
  self.assertNotIn('<service android:name=".BackgroundVoiceService"',self.m)
  self.assertIn('onPause()',self.j)
  self.assertIn('recognizer.cancel()',self.j)
 def test_separate_package(self):self.assertIn('com.forgefront.praxis',self.m)
 def test_local_safe_text(self):
  self.assertIn('body.textContent',self.h)
  self.assertIn('p.textContent',self.h)
  self.assertIn('default-src \'none\'',self.h)
 def test_sensitive_keys_not_in_project(self):
  self.assertIn('ConvertFrom-SecureString',self.b)
  self.assertIn('PraxisSigning',self.b)
  self.assertNotIn('-storepass android',self.b)
 def test_external_action_uses_intents(self):
  self.assertIn('Intent.ACTION_SEND',self.j)
  self.assertIn('Intent.ACTION_VIEW',self.j)
  self.assertIn('AlarmClock.ACTION_SET_TIMER',self.j)
 def test_no_fake_backends(self):
  self.assertNotIn('api.openai.com',self.h)
  self.assertIn('AI SERVICE NOT CONNECTED',self.h)
if __name__=='__main__':unittest.main(verbosity=2)
