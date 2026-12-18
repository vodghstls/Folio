"""Produce one Windows batch file with a readable, inline PowerShell command."""
from pathlib import Path
import sys
lines = Path(__file__).with_name('update.ps1').read_text().splitlines()
body = []
for line in lines:
    assert not any(c in line for c in '"%!^')
    if line.endswith(' {') or line.strip() == '}':
        body.append(line)
    else:
        body.append(line + ';')
    if line.strip() == '}':
        body[-1] += ';'
cmd = 'powershell.exe -NoProfile -NonInteractive -Command ' + ' ^\n'.join('"'+line+'"' for line in body)
assert len(cmd)<7900
batch = '@echo off\nsetlocal DisableDelayedExpansion\n'+cmd+'\nif errorlevel 1 (\n echo Update failed. Keep your existing installation and try again.\n pause\n exit /b 1\n)\ntimeout /t 6 >nul\n'
Path(sys.argv[1]).write_bytes(batch.replace('\n','\r\n').encode('ascii'))
