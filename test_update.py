import hashlib
import io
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


class ExtractTests(unittest.TestCase):
    def tree(self, data, **where):
        digest = hashlib.sha256(data).hexdigest()
        return {
            "files": {
                "a.js": {"size": len(data), "integrity": {"hash": digest}, **where}
            }
        }

    def test_packed_and_unpacked(self):
        with tempfile.TemporaryDirectory() as folder:
            out, unpacked = Path(folder) / "out", Path(folder) / "unpacked"
            unpacked.mkdir()
            (unpacked / "a.js").write_bytes(b"outside")
            update.extract(
                io.BytesIO(b"__inside"), 2, self.tree(b"inside", offset="0"), out, unpacked
            )
            self.assertEqual((out / "a.js").read_bytes(), b"inside")
            update.extract(
                io.BytesIO(), 0, self.tree(b"outside", unpacked=True), out, unpacked
            )
            self.assertEqual((out / "a.js").read_bytes(), b"outside")

    def test_changed_unpacked_file(self):
        with tempfile.TemporaryDirectory() as folder:
            (Path(folder) / "a.js").write_bytes(b"changed")
            with self.assertRaisesRegex(ValueError, "integrity"):
                update.extract(
                    io.BytesIO(),
                    0,
                    self.tree(b"outside", unpacked=True),
                    Path(folder) / "out",
                    Path(folder),
                )
