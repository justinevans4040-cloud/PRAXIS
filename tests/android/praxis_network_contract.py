import pathlib, unittest
R=pathlib.Path(__file__).resolve().parents[2]
M=(R/'app/src/main/AndroidManifest.xml').read_text('utf-8-sig')
J=(R/'app/src/main/java/com/forgefront/praxis/MainActivity.java').read_text('utf-8-sig')
H=(R/'app/src/main/assets/index.html').read_text('utf-8-sig')
B=(R/'build.ps1').read_text('utf-8-sig')
identity=R/'app/src/main/java/com/forgefront/praxis/PairingIdentity.java'
client=R/'app/src/main/java/com/forgefront/praxis/GatewayClient.java'
class AndroidConnection(unittest.TestCase):
 def test_secure_network_permission(self):
  self.assertIn('android.permission.INTERNET',M)
  self.assertIn('android:usesCleartextTraffic="false"',M)
 def test_native_device_identity(self):
  t=identity.read_text('utf-8-sig') if identity.exists() else ''
  for word in ('AndroidKeyStore','SHA256withECDSA','PRAXIS-V1','getPublicKeyPem'):
   self.assertIn(word,t)
 def test_tls_client(self):
  t=client.read_text('utf-8-sig') if client.exists() else ''
  self.assertIn('HttpsURLConnection',t)
  self.assertIn('https://ichabodcrane.tail988b17.ts.net:8447',t)
  for forbidden in ('setHostnameVerifier','X509TrustManager','http://100.77.131.28'):
   self.assertNotIn(forbidden,t)
 def test_bridge_and_ui(self):
  for marker in ('gatewayPair()','gatewayPairStatus()','gatewayCapabilities()','gatewayChat(String','onGatewayResult'):
   self.assertIn(marker,J)
  for marker in ('PAIR DEVICE','onGatewayResult'):
   self.assertIn(marker,H)
 def test_signed_upgrade(self):
  self.assertIn('package="com.forgefront.praxis"',M)
  self.assertIn('--version-code 4 --version-name 0.4.0',B)
  self.assertIn('PraxisSigning',B)
  self.assertIn('Get-ChildItem',B)
if __name__=='__main__':unittest.main(verbosity=2)
