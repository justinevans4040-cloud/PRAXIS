import sys
from pathlib import Path
from unittest import TestCase, main
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parent))
import jarvis_download_server as s

class DeliveryGate(TestCase):
    def test_phone_and_build_machine_have_explicit_access(self):
        self.assertIn("100.83.225.17",s.ALLOWED)
        self.assertIn("100.125.245.10",s.ALLOWED)
        self.assertNotIn("0.0.0.0",s.ALLOWED)

    def test_other_tailnet_devices_denied(self):
        for peer in ("100.111.24.85","100.88.77.110","127.0.0.1","192.168.12.200",""):
            code,_=s.lookup("/JARVIS-Recovery-S24-v0.2.0.apk",peer)
            self.assertEqual(code,403,peer)

    def test_no_listing_old_apk_or_path_traversal(self):
        invalid=(
            "/", "/JARVIS-Recovery-S24-v0.1.0.apk",
            "/%2e%2e/.env", "/.git/config",
            "/../../private.key", "/JARVIS-Recovery-SOURCE-v0.2.0.zip?download=1",
            "//JARVIS-Recovery-S24-v0.2.0.apk",
        )
        for path in invalid:
            with self.subTest(path=path):
                code,_=s.lookup(path,"100.83.225.17")
                self.assertEqual(code,404)

    def test_serves_only_two_named_files(self):
        self.assertEqual(len(s.ARTIFACTS),2)
        with patch.object(s,"ROOT",Path(__file__).resolve().parent.parent),patch.object(Path,"is_file",return_value=True),patch.object(Path,"stat") as fake:
            fake.return_value.st_size=25114
            code,item=s.lookup("/JARVIS-Recovery-S24-v0.2.0.apk","100.83.225.17")
            self.assertEqual(code,200)
            self.assertEqual(item[1],"application/vnd.android.package-archive")

    def test_rejects_large_packages(self):
        with patch.object(Path,"is_file",return_value=True),patch.object(Path,"stat") as fake:
            fake.return_value.st_size=s.MAX_FILE_BYTES+1
            code,_=s.lookup("/JARVIS-Recovery-S24-v0.2.0.apk","100.83.225.17")
            self.assertEqual(code,503)

if __name__=="__main__":main(verbosity=2)
