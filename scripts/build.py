#!/usr/bin/env python3
"""Create the public static deployment, excluding locally fetched guest binaries."""
from pathlib import Path
import shutil
root=Path(__file__).resolve().parents[1]
out=root/"dist"
if out.exists(): shutil.rmtree(out)
shutil.copytree(root/"site",out,ignore=lambda path,names: [n for n in names if Path(path).name=="guest" and n.endswith(".bin")])
print(f"Public static build: {out}")
