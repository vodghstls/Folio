"""Bundle the original PowerShell script in a single Windows batch file."""
from pathlib import Path
import sys

# Keep cmd.exe out of the payload, including its line continuations and quoting.
launcher = r"""@echo off
setlocal DisableDelayedExpansion
set "FOLIO_BATCH=%~f0"
powershell.exe -NoProfile -NonInteractive -Command "& ([scriptblock]::Create(([IO.File]::ReadAllText($env:FOLIO_BATCH) -split '(?m)^:FOLIO_SCRIPT\r?$',2)[1]))"
if errorlevel 1 (
 echo Update failed. Keep your existing installation and try again.
 pause
 exit /b 1
)
timeout /t 6 >nul
exit /b 0
:FOLIO_SCRIPT
"""
script = Path(__file__).with_name('update.ps1').read_text(encoding='utf-8')
Path(sys.argv[1]).write_bytes((launcher + script).replace('\n', '\r\n').encode('utf-8'))
