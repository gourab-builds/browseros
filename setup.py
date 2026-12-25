#!/usr/bin/env python3
"""Verify or prepare local BrowserOS boot assets and serve the isolated frontend."""
import argparse, functools, hashlib, http.server, pathlib, shutil, urllib.request, webbrowser
ROOT = pathlib.Path(__file__).resolve().parent
SITE = ROOT / "site"
ASSETS = {
 "buildroot-bzimage68.bin": ("https://i.copy.sh/buildroot-bzimage68.bin", 10068480, "507a759c70ab7a490a233be454d0b5b88bc667956a410b531cb4edc091e2eb1c"),
 "seabios.bin": ("https://raw.githubusercontent.com/copy/v86/77214eb3ef647e0558ad79258270e17490cd8c98/bios/seabios.bin", 131072, "73e3f359102e3a9982c35fce98eb7cd08f18303ac7f1ba6ebfbe6cdc1c244d98"),
 "vgabios.bin": ("https://raw.githubusercontent.com/copy/v86/77214eb3ef647e0558ad79258270e17490cd8c98/bios/vgabios.bin", 36352, "a4bc0d80cc3ca028c73dafa8fee396b8d054ce87ebd8abfbd31b06b437607880"),
}
def verified(path, length, digest):
    return path.is_file() and path.stat().st_size == length and hashlib.sha256(path.read_bytes()).hexdigest() == digest
def prepare(download=True):
    (SITE/"guest").mkdir(exist_ok=True)
    for name, (url, length, digest) in ASSETS.items():
        path=SITE/"guest"/name
        if verified(path,length,digest): continue
        cached=ROOT/"guest"/name
        if verified(cached,length,digest):
            shutil.copy2(cached,path)
        elif download:
            print(f"Fetching {name} from the upstream project…",flush=True)
            req=urllib.request.Request(url, headers={"User-Agent":"BrowserOS-local-setup/1.0"})
            with urllib.request.urlopen(req,timeout=90) as response:
                data=response.read(length+1)
            if len(data)!=length or hashlib.sha256(data).hexdigest()!=digest:
                raise RuntimeError(f"Integrity check failed for {name}; refusing to install it")
            tmp=path.with_suffix(".tmp"); tmp.write_bytes(data); tmp.replace(path)
        else:
            raise RuntimeError(f"Missing/invalid {name}; run python3 setup.py once to prepare it")
        if not verified(path,length,digest): raise RuntimeError(f"Integrity check failed for {name}")
class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".wasm":"application/wasm",".bin":"application/octet-stream"}
    def end_headers(self):
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        self.send_header("Cross-Origin-Resource-Policy","same-origin")
        super().end_headers()
def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port",type=int,default=8766)
    parser.add_argument("--no-download",action="store_true")
    parser.add_argument("--no-open",action="store_true")
    parser.add_argument("--prepare-only",action="store_true")
    args=parser.parse_args(); prepare(not args.no_download)
    if args.prepare_only:return
    server=http.server.ThreadingHTTPServer(("127.0.0.1",args.port),functools.partial(Handler,directory=str(SITE)))
    url=f"http://127.0.0.1:{args.port}/"
    print(f"BrowserOS ready: {url}\nPress Ctrl+C to stop. A booted tab can continue running.",flush=True)
    if not args.no_open: webbrowser.open(url)
    try:server.serve_forever()
    except KeyboardInterrupt: pass
    finally:server.server_close()
if __name__=="__main__": main()
