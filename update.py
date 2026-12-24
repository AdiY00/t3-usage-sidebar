"""Patch the matching desktop runtime, leaving the installed app untouched."""

import hashlib
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

here = Path(__file__).resolve().parent
home = Path.home()
live = home / ".t3/frontends/sidebar-usage"
node = os.environ.get("T3_SIDEBAR_NODE") or shutil.which("node") or "node"
ident = r"[$\w]+"
view = os.environ.get("T3_SIDEBAR_VIEW", "view.js")
sources = ["update.py", "source.js", view]
helpers = ["Mo", "Tc", "Es", "eu", "As", "Ir"]
# The native view also borrows T3's tooltip and router link.
native = ["Link", "TipTrigger", "TipPopup", "Tip"] if view == "native.js" else []


def one(pattern, text):
    hits = list(re.finditer(pattern, text))
    if len(hits) != 1:
        raise ValueError(f"Upstream layout changed ({len(hits)} matches): {pattern}")
    return hits[0]


def remap(template, mapping):
    return re.sub(
        r"(?<![\w$.])(?:" + "|".join(map(re.escape, mapping)) + r")(?![\w$])",
        lambda m: mapping[m[0]],
        (here / template).read_text(),
    )


def chat(s):
    # Resolve minified bindings from T3's own provider and usage components.
    a = one(
        r"(@)\((@)\((@)\.providersValueAtom\(@\)\)\?\?(@),@\),@=(@)\((@)\),@=\(0,(@)\.useRef\)\(null\),@=(@)\(\),@=Date.parse\(.{1,30}?\),@=@\(@,@,@,@,@\),@=(@)\(@,@\)".replace(
            "@", ident
        ),
        s,
    )
    mapping = dict(zip(["Cr", "au", "gs", "Hs", "Es", "IF", "Z", "Mh", "SF"], a.groups()))
    section = s[a.end() : a.end() + 3000]
    mapping["r2"] = one(
        r"\.jsx\)\((@),\{driverKind:@,displayName:@,iconClassName:".replace("@", ident),
        section,
    )[1]
    pools = one(
        r"(@)\((@)\(new Map\(\[\[@,\{entry:\{target:\{label:``\}\},serverConfig:\{providers:".replace(
            "@", ident
        ),
        s,
    )
    mapping.update(zip(["Tc", "Mo"], pools.groups()))
    read = one(
        r"\.remainingPercent:(@)\(@\);.{0,190}?let @=(@)\(@,@\),.{0,110}?\.paceRemainingPercent:(@)\(".replace(
            "@", ident
        ),
        s,
    )
    mapping.update(zip(["eu", "As", "Ir"], read.groups()))
    if native:
        row = one(
            r"\.jsx\)\((@),\{to:`/usage`,onClick:@,\.\.\.@\}\).{0,2600}?\.jsxs\)\((@),\{render:@,children:\[@,@,@\]\}\).{0,500}?\.jsx\)\((@),\{side:`left`,sideOffset:16,.{0,250}?\.jsxs\)\((@),\{children:\[@,@\]\}\)".replace(
                "@", ident
            ),
            s,
        )
        mapping.update(zip(native, row.groups()))

    def binding(key):
        m = one(r"([\w$]+) as " + re.escape(mapping[key]) + r"[,}]", s[: a.start()])
        return m[1], s[m.end() :].split('from"', 1)[1].split('"', 1)[0]

    icon, path = binding("r2")
    imports = []
    for key in helpers + native:
        symbol, module = binding(key)
        imports.append(f'import {{{symbol} as sidebar{key}}} from "{module}";')
    return icon, path, imports


def main(s, bindings):
    icon, path, imports = bindings
    reg = one(
        r"registry:(@),connectedEnvironmentIdsAtom:@.connectedEnvironmentIdsAtom,serverConfigsAtom:(@),watchEnvironment:".replace(
            "@", ident
        ),
        s,
    )
    slot = one(r'"data-slot":`sidebar-footer`', s)
    component = re.findall(r"function (" + ident + r")\(", s[: slot.start()])[-1]
    anchor = one(
        r"\(0,("
        + ident
        + r")\.jsxs\)\("
        + re.escape(component)
        + r",\{className:`@container`,children:\[",
        s,
    )
    react = max(
        set(re.findall(r"(" + ident + r")\.useSyncExternalStore", s)),
        key=lambda k: s.count(k + ".useSyncExternalStore"),
    )
    borrowed = {k: "sidebar" + k for k in helpers + native}
    extra = remap(view, {"Q": anchor[1], "Z": react, **(borrowed if native else {})})
    source = remap(
        "source.js",
        {
            "Z": react,
            "SIDEREG": reg[1],
            "SIDEATOM": reg[2],
            **borrowed,
        },
    )
    extra = (
        "\n".join(imports)
        + "\n"
        + source.replace("ICONPATH", path).replace("ICONEXPORT", icon)
        + "\n"
        + extra
    )
    return (
        s[: anchor.end()]
        + f"(0,{anchor[1]}.jsx)(CompactSidebarUsage,{{}}),"
        + s[anchor.end() :]
        + "\n"
        + extra
    )


def build(src):
    (chatpath,) = (src / "assets").glob("ChatView-*.js")
    (path,) = (src / "assets").glob("main-*.js")
    files = {path.name: main(path.read_text(), chat(chatpath.read_text()))}
    for data in files.values():
        subprocess.run(
            [node, "--input-type=module", "--check"], input=data, text=True, check=True
        )
    return files


def publish(src, dest, version):
    marker = ".sidebar-version"
    if (dest / marker).is_file() and (dest / marker).read_text() == version:
        return
    if dest.exists() and not (dest / marker).is_file():
        raise ValueError("Refusing to overwrite an unmanaged frontend")
    dest.parent.mkdir(parents=True, exist_ok=True)
    files = build(src)
    backup = dest.with_name(dest.name + "-previous")
    with tempfile.TemporaryDirectory(
        dir=dest.parent, prefix=".sidebar-stage-"
    ) as folder:
        stage = Path(folder) / "build"
        shutil.copytree(src, stage)
        for name, data in files.items():
            (stage / "assets" / name).write_text(data)
        index = stage / "index.html"
        entry = one(
            r'<script type="module"[^>]*src="/(assets/[^"]+\.js)"', index.read_text()
        )[1]
        if not (stage / entry).is_file():
            raise ValueError("Missing entry module")
        (stage / marker).write_text(version)
        with index.open("a") as f:
            f.write(f"\n<!-- sidebar usage {version} -->\n")
        if not dest.exists():
            stage.rename(dest)
            print("Installed sidebar", dest)
            return
        if backup.exists():
            if not (backup / ".sidebar-backup").exists():
                raise ValueError("Unrecognized backup directory")
            shutil.rmtree(backup)
        dest.rename(backup)
        try:
            (backup / ".sidebar-backup").touch()
            stage.rename(dest)
        except BaseException:
            backup.rename(dest)
            raise
        (dest / "index.html").touch()
        print("Published sidebar build", version)


def running_archive():
    app = Path(
        os.environ.get("T3_APPIMAGE", home / ".local/share/t3code/T3-Code.AppImage")
    ).resolve()
    for proc in Path("/proc").glob("[0-9]*"):
        try:
            if (
                proc.stat().st_uid != os.getuid()
                or (proc / "comm").read_text().strip() != "t3code"
            ):
                continue
            if b"APPIMAGE=" + bytes(app) not in (proc / "environ").read_bytes().split(
                b"\0"
            ):
                continue
            exe = (proc / "exe").resolve(strict=True)
            if exe.name == "t3code":
                return exe.parent / "resources/app.asar"
        except OSError:
            continue


def mac_archive():
    apps = [os.environ["T3_APP"]] if "T3_APP" in os.environ else []
    found = [Path(p) for p in apps] or sorted(Path("/Applications").glob("T3 Code*.app"))
    if len(found) != 1:
        raise SystemExit(f"Set T3_APP to your T3 Code app ({len(found)} found)")
    return found[0] / "Contents/Resources/app.asar"


def extract(f, base, tree, target, unpacked):
    target.mkdir(exist_ok=True)
    for name, item in tree["files"].items():
        if name in ("", ".", "..") or Path(name).name != name:
            raise ValueError("Invalid archive path")
        path = target / name
        if "files" in item:
            extract(f, base, item, path, unpacked / name)
            continue
        if item.get("unpacked"):
            data = (unpacked / name).read_bytes()
        else:
            f.seek(base + int(item["offset"]))
            data = f.read(item["size"])
        if (
            len(data) != item["size"]
            or hashlib.sha256(data).hexdigest() != item["integrity"]["hash"]
        ):
            raise ValueError("Asset integrity failure: " + name)
        path.write_bytes(data)


def desktop(archive):
    import json
    import struct

    if not archive:
        print("Waiting for T3 desktop")
        return
    with archive.open("rb") as f:
        _, size, _, length = struct.unpack("<4I", f.read(16))
        tree = json.loads(f.read(length))
        unpacked = Path(str(archive) + ".unpacked")
        for key in ["apps", "server", "dist", "client"]:
            tree = tree["files"][key]
            unpacked /= key
        digest = hashlib.sha256(json.dumps(tree, sort_keys=True).encode())
        for name in sources:
            digest.update((here / name).read_bytes())
        version = digest.hexdigest()
        marker = live / ".sidebar-version"
        if marker.is_file() and marker.read_text() == version:
            print("Sidebar current", version)
            return
        if live.exists() and not marker.exists():
            raise ValueError("Existing unmanaged frontend")
        live.parent.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory(dir=live.parent) as tmp:
            src = Path(tmp)
            extract(f, 8 + size, tree, src, unpacked)
            publish(src, live, version)


def wsl():
    profile = os.environ.get("T3_WINDOWS_HOME")
    if not profile:
        raise SystemExit("Set T3_WINDOWS_HOME to your mounted Windows profile")
    windows = Path(profile)
    resources = windows / "AppData/Local/Programs/t3code/resources"
    dest = windows / ".t3/frontends/sidebar-usage"
    sha = (resources / "wsl-runtime.tar.gz.sha256").read_text().split()[0]
    if not re.fullmatch("[a-f0-9]{64}", sha):
        raise ValueError("Invalid runtime identifier")
    runtime = home / ".t3/wsl-runtime" / ("sha256-" + sha)
    if not (runtime / ".t3code-wsl-runtime-ready").is_file():
        print("Waiting for T3 to install its matching WSL runtime")
        return
    digest = hashlib.sha256()
    for name in sources:
        digest.update((here / name).read_bytes())
    publish(runtime / "client", dest, sha + "-" + digest.hexdigest()[:12])


if __name__ == "__main__":
    if "microsoft" in os.uname().release.lower() or os.getenv("T3_WINDOWS_HOME"):
        wsl()
    else:
        desktop(mac_archive() if sys.platform == "darwin" else running_archive())
