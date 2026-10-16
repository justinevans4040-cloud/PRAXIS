import unittest,importlib.util
from pathlib import Path
P=Path(__file__).resolve().parent.parent/'deploy/praxis_v04_download.py'
spec=importlib.util.spec_from_file_location('praxis_delivery',P)
mod=importlib.util.module_from_spec(spec)
if spec.loader:spec.loader.exec_module(mod)
class SecureDelivery(unittest.TestCase):
 def test_allows_only_approved_phone_and_build_host(self):
  self.assertIn('100.83.225.17',mod.ALLOWED)
  self.assertIn('100.125.245.10',mod.ALLOWED)
  self.assertEqual(mod.lookup('/PRAXIS-S24-v0.4.0.apk','127.0.0.1')[0],403)
 def test_denies_directory_listing_and_traversal(self):
  for url in ('/','/README.md','/PRAXIS-S24-v0.3.0.apk','/../../secrets',
              '/PRAXIS-S24-v0.4.0.apk?d=1'):
   self.assertEqual(mod.lookup(url,'100.83.225.17')[0],404)
 def test_exact_deliverables_only(self):
  self.assertEqual(len(mod.ARTIFACTS),2)
  self.assertIn('/PRAXIS-S24-v0.4.0.apk',mod.ARTIFACTS)
  self.assertIn('/PRAXIS-SOURCE-v0.4.0.zip',mod.ARTIFACTS)
if __name__=='__main__':unittest.main(verbosity=2)
