import shutil
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import deploy


class PipelineTests(unittest.TestCase):
    def test_physical_only(self):
        def device(udid, reality):
            return dict(hardwareProperties=dict(reality=reality, deviceType="iPhone", udid=udid),
                        connectionProperties=dict(pairingState="paired"),
                        deviceProperties=dict(name="Teste"))
        devices = [device("a", "physical"), device("b", "simulated")]
        with patch.object(deploy, "device_json", return_value={"devices": devices}):
            self.assertEqual(deploy.phone(None), "a")
            devices.append(device("c", "physical"))
            with self.assertRaises(SystemExit):
                deploy.phone(None)
            with self.assertRaises(SystemExit):
                deploy.phone("b")

    def test_watch_sync(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            ios = root / "ios-app"
            www = ios / "www"
            www.mkdir(parents=True)
            (www / "ios.css").write_text("/* iOS */")
            shutil.copy(deploy.IOS / "deploy.py", ios)
            shutil.copytree(deploy.ROOT / "pecas-neo", root / "pecas-neo")
            (root / "Visualizar partidas.html").write_text('<head><script src="novo.js"></script></head>')
            for name in ("LICENSE", "THREE-LICENSE", "revisao-dados.js", "novo.js"):
                (root / name).write_text("original")
            def wait_for(content):
                for _ in range(65):
                    if (www / "novo.js").exists() and (www / "novo.js").read_text() == content:
                        return
                    time.sleep(.1)
                self.fail("Alteração não sincronizada")
            proc = subprocess.Popen([sys.executable, ios / "deploy.py", "--watch", "--sync"])
            try:
                wait_for("original")
                before = (www / "index.html").stat().st_mtime_ns
                (root / "novo.js").write_text("alterado")
                wait_for("alterado")
                self.assertEqual(before, (www / "index.html").stat().st_mtime_ns)
                self.assertIn("ios.css", (www / "index.html").read_text())
            finally:
                proc.terminate()
                proc.wait()


if __name__ == "__main__":
    unittest.main()
