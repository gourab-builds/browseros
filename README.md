# BrowserOS

**A genuine Linux workspace, inside your browser.**

BrowserOS boots Buildroot Linux on an emulated 32-bit x86 PC with v86 and WebAssembly. This is a real guest operating system, not a terminal simulation or remote shell.

**Live demo:** [BrowserOS](https://browseros-gourab.pages.dev/)

## Features

- Linux 6.8.12 (i686), Buildroot, BusyBox and a serial console built on xterm.js.
- Boot, pause/resume, restart, power off; choose 64, 128 or 256 MB of guest RAM.
- System and process inspection, filesystem exercises, integrated Linux learning lab.
- Direct terminal input, separate command bar with history, CTRL+C/D, arrows, Tab, terminal expansion and log export.
- Download and restore VM snapshots. Use the same BrowserOS version and RAM setting.
- No remote shell, public accounts, tracking, guest network relay or host filesystem mount.
- Responsive lightweight UI, keyboard accessibility and reduced-motion support.

## Local setup

Install Python 3; clone or extract the repository, open a terminal within the folder, then run:

```sh
python3 setup.py
```

Windows: use `py -3 setup.py` if needed. macOS: `./START-MAC.command` is a launcher. The first launch downloads and SHA-256 verifies the official guest image and firmware. The Python server binds to loopback and opens <http://127.0.0.1:8766/>. Use `--no-download` for later offline sessions, `--no-open` to avoid opening a browser, `--port 8767` to change the local port, or `--prepare-only` to download/verify without launching.

Click **Boot Linux**, wait for **Linux online**, and run real guest commands:

```sh
uname -a
ps
uptime
free -m
pwd
ls -la
mkdir -p /tmp/lab
echo "Hello from Linux" > /tmp/lab/message.txt
cat /tmp/lab/message.txt
hello
about
developer
```

The final three are custom BusyBox shell functions initialized within the guest. Use `busybox --list` to discover installed applets. No command is evaluated against the host system.

## How it works

```text
Python local file server or static Pages site
    -> HTML / CSS / v86 + WebAssembly / xterm.js
    -> emulated x86 PC, memory, BIOS and serial port
    -> actual Linux kernel + integrated Buildroot/BusyBox filesystem
    -> guest shell with serial stdin and stdout
```

After local boot, stop the Python server (Ctrl+C) and run `uptime` in the existing tab: the VM continues running in memory. Reloading or opening a new tab needs the server/assets again. Guest changes are volatile unless you save a snapshot. Snapshots may contain guest files and history; keep them private. Networking is intentionally not connected to an external relay; this is an educational guest, not a general-purpose cloud development environment.

## Sources and licenses

- [v86](https://github.com/copy/v86) official npm package 0.5.504; license preserved in `site/vendor/V86-LICENSE.txt`.
- [xterm.js](https://github.com/xtermjs/xterm.js) and fit addon; MIT notices included in `site/vendor/`.
- [Linux](https://www.kernel.org/), [Buildroot](https://buildroot.org/), [BusyBox](https://busybox.net/), [SeaBIOS](https://github.com/coreboot/seabios), [VGA BIOS](https://www.nongnu.org/vgabios/). The [v86 guest image information](https://github.com/copy/images) documents upstream build references.
- The public application fetches the verified kernel from a [documented public CORS mirror](https://tools.simonwillison.net/v86), and firmware from upstream GitHub, checking each SHA-256. Local setup fetches the [official v86 guest](https://i.copy.sh/buildroot-bzimage68.bin). If the hosted asset is unavailable, download the official kernel and select it in Settings. The public source and deployment exclude downloaded firmware and kernel binaries; their original authorship and licenses remain unchanged.
- See `site/licenses.html` for notices and source links. BrowserOS is an independent interface, not a claim of authorship of the Linux kernel, emulator or libraries.

## Development and testing

The vendored web assets make Python sufficient to run the application. Node.js is needed for tests/development only:

```sh
npm ci
npm test
python3 setup.py --no-open
# in another terminal
npx playwright install webkit
node tests/smoke.cjs http://127.0.0.1:8766/ chromium
node tests/smoke.cjs http://127.0.0.1:8766/ webkit
```

On macOS the Chromium test uses installed Chrome. Override with `CHROME_PATH`. The regression suite tests six responsive widths, actual guest commands, navigation, pause/resume, expansion, restart and power off. Chrome also verifies offline execution and machine-state restoration of a real guest file.

 Build production:

```sh
python3 scripts/build.py
```

Deploy `dist/` to Cloudflare Pages; the generated bundle excludes locally fetched guest binaries and includes security headers.

## Layout

- `site/`: responsive web frontend and third-party license notices.
- `guest/`: local guest asset notes and ignored cache.
- `setup.py`: verified local setup and server.
- `scripts/build.py`: public static build.
- `tests/`: static and real browser checks.

Gourab Dandapat · [gourab-builds](https://github.com/gourab-builds)
