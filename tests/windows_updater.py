"""Offline Windows smoke test for the generated one-click updater."""
from pathlib import Path
from tempfile import TemporaryDirectory
import shutil
import subprocess
import sys

root = Path(__file__).resolve().parents[1]
with TemporaryDirectory(prefix="Folio & test ") as tmp:
    folder = Path(tmp)
    shutil.copy(root / "devtools/package.py", folder)
    script = (root / "devtools/update.ps1").read_text(encoding="utf-8")
    for success in (True, False):
        sha = "a" * 40 if success else "invalid"
        mock = ("$env:LOCALAPPDATA = (Get-Location).Path\n"
                "function Invoke-RestMethod { @{sha='" + sha + "'} }\n"
                "function Invoke-WebRequest { throw 'Unexpected download' }\n")
        (folder / "update.ps1").write_text(mock + script, encoding="utf-8")
        live = folder / "FolioDev/Extension"
        live.mkdir(parents=True, exist_ok=True)
        (live / "reload.js").touch()
        (live / "manifest.json").write_text('{"version_name":"dev-' + 'a'*40 + '"}')
        subprocess.run([sys.executable, "package.py", "Update-Folio.bat"], cwd=tmp, check=True)
        run = subprocess.run(["cmd.exe", "/d", "/c", "Update-Folio.bat"], cwd=tmp,
                             input=b"\n", stdout=subprocess.PIPE, stderr=subprocess.STDOUT, timeout=20)
        expected = b"Already current: aaaaaaa" if success else b"Invalid GitHub revision"
        assert expected in run.stdout and run.returncode == int(not success), run.stdout
print("Windows updater OK")
