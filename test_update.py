import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

import update


class PublishTests(unittest.TestCase):
    def test_rotation(self):
        with tempfile.TemporaryDirectory() as folder:
            src = Path(folder) / "source"
            dest = Path(folder) / "sidebar"
            (src / "assets").mkdir(parents=True)
            (src / "assets/index.js").touch()
            (src / "index.html").write_text(
                '<script type="module" src="/assets/index.js"></script>'
            )
            with patch.object(
                update, "build", return_value={"main.js": "patched"}
            ) as build:
                update.publish(src, dest, "one")
                update.publish(src, dest, "one")
                build.assert_called_once()
                update.publish(src, dest, "two")
                self.assertEqual(
                    (Path(folder) / "sidebar-previous/.sidebar-version").read_text(),
                    "one",
                )
                (src / "assets/index.js").unlink()
                with self.assertRaises(ValueError):
                    update.publish(src, dest, "three")
                self.assertEqual((dest / ".sidebar-version").read_text(), "two")

    def test_unmanaged_directory(self):
        with tempfile.TemporaryDirectory() as folder:
            with self.assertRaisesRegex(ValueError, "unmanaged"):
                update.publish(Path(folder), Path(folder), "one")
