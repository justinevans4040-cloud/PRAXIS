from pathlib import Path
import unittest
R=Path(__file__).resolve().parent.parent
H=R/'app/src/main/assets/index.html'
M=R/'app/src/main/AndroidManifest.xml'
J=R/'app/src/main/java/com/forgefront/praxis/MainActivity.java'
class PraxisAcceptance(unittest.TestCase):
 @classmethod
 def setUpClass(c):
  c.html=H.read_text('utf-8-sig')
  c.manifest=M.read_text('utf-8-sig')
  c.java=J.read_text('utf-8-sig') if J.exists() else ''
 def test_identity(self):
  self.assertIn('package="com.forgefront.praxis"',self.manifest)
  self.assertIn('PRAXIS',self.html)
  self.assertNotIn('JARVIS',self.html)
 def test_master_art_direction(self):
  for term in ('rune-ring','rune','core-orb','hero-landscape','PRAXIS'):
   with self.subTest(term=term):self.assertIn(term,self.html)
 def test_real_views(self):
  for name in ('home','devices','notes','tools','settings'):
   self.assertIn('data-view="'+name+'"',self.html)
  self.assertIn('function openView(',self.html)
  self.assertIn('function run(',self.html)
 def test_notes_crud(self):
  for name in ('praxis.notes.v1','function saveNote(', 'function deleteNote(', 'function editNote(', 'function exportNotes('):
   self.assertIn(name,self.html)
 def test_secure_network_and_local_voice_boundaries(self):
  self.assertIn('android.permission.INTERNET',self.manifest)
  self.assertIn('android:usesCleartextTraffic="false"',self.manifest)
  self.assertIn('Ichabod AI',self.html)
  self.assertIn('NOT CONNECTED',self.html)
  self.assertIn('createOnDeviceSpeechRecognizer',self.java)
  self.assertNotIn('createSpeechRecognizer(this)',self.java)
 def test_native_bridge(self):
  self.assertIn('window.PRAXIS',self.java)
  self.assertIn('@JavascriptInterface public void shareText(',self.java)
  self.assertIn('@JavascriptInterface public void listen()',self.java)
 def test_accessibility(self):
  self.assertIn('prefers-reduced-motion',self.html)
  self.assertIn('min-height:48px',self.html)
  self.assertIn('aria-label="Activate PRAXIS',self.html)
  self.assertIn('position:fixed',self.html)
 def test_no_dead_ai(self):
  self.assertIn('AI SERVICE NOT CONNECTED',self.html)
  self.assertNotIn('Systems online. Voice interface ready.',self.html)
if __name__=='__main__':unittest.main(verbosity=2)
