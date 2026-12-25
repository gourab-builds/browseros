<div align="center">

# BrowserOS

**A genuine Linux workspace, inside your browser.**

[![Live demo](https://img.shields.io/badge/Live%20demo-BrowserOS-4fd1b6?style=for-the-badge)](https://browseros-gourab.pages.dev/)
[![Linux](https://img.shields.io/badge/Linux-6.8.12-17242d?style=for-the-badge&logo=linux)](https://www.kernel.org/)
[![WebAssembly](https://img.shields.io/badge/WebAssembly-v86-654ff0?style=for-the-badge&logo=webassembly)](https://github.com/copy/v86)

[Launch BrowserOS](https://browseros-gourab.pages.dev/) · [Download source ZIP](https://github.com/gourab-builds/browseros/archive/refs/heads/main.zip) · [Quick start](#local-setup)

</div>

![BrowserOS running a genuine Linux guest in the terminal](docs/browseros-preview.png)

BrowserOS boots Buildroot Linux on an emulated 32-bit x86 PC with v86 and WebAssembly. This is a real guest operating system, not a terminal simulation or remote shell.

**Live demo:** [BrowserOS](https://browseros-gourab.pages.dev/)

## Features

- Linux 6.8.12 (i686), Buildroot, BusyBox and a serial console built on xterm.js.
- Boot, pause/resume, restart, power off; choose 64, 128 or 256 MB of guest RAM.
- System and process inspection, filesystem exercises, integrated Linux learning lab.
- Direct terminal input, separate command bar with history, CTRL+C/D, arrows, Tab, terminal expansion and log export.
- **Terminal image studio:** capture the last command and its output, visible terminal, recent output or selected text; customize a gradient theme, title, padding and resolution, then download a polished PNG. All rendering stays on your device. The capture button's tactile press effect is adapted from [UI Layouts Creative Buttons](https://www.ui-layouts.com/components/buttons) (MIT).
- Download and restore VM snapshots. Use the same BrowserOS version and RAM setting.
- No remote shell, public accounts, tracking, guest network relay or host filesystem mount.
- Responsive lightweight UI, keyboard accessibility and reduced-motion support.
- A built-in **How to use** walkthrough for newcomers, including commands, session controls and offline setup.

## Terminal image studio

Capture a real Linux command and its output as a professional, shareable PNG without sending any terminal contents to a server.

1. Boot the guest and run a command in the console.
2. Select **Capture** in the guest console toolbar.
3. Choose the last command and output, visible terminal, recent 60 lines, or selected text.
4. Customize Aurora, Midnight, Sunset or Paper theme, title, padding, 1×/2× resolution and optional BrowserOS signature.
5. Review the preview (avoid sharing private terminal contents), then select **Download PNG**. The browser saves the image directly to your device.

![Terminal image studio with live output and customization controls](docs/terminal-image-studio.png)

**Example of an actual PNG exported from BrowserOS:**

![An exported BrowserOS image showing the real Linux kernel, hello command and uptime](docs/terminal-capture-example.png)

The capture and help buttons use a lightweight tactile press interaction adapted from MIT-licensed [UI Layouts Creative Buttons](https://www.ui-layouts.com/components/buttons). All rendering uses the browser canvas, with no image rendering API or extra framework.

## Local setup

### Requirements

| Requirement | Details |
| --- | --- |
| Browser | Modern Chrome, Edge, Firefox or Safari with WebAssembly |
| Python | Python 3: [official downloads](https://www.python.org/downloads/) |
| Internet | First setup only, to obtain verified upstream Linux and firmware |
| Storage | Allow room for the downloaded guest assets and optional VM snapshots |
| Node.js | Optional; only for automated developer tests |

No VirtualBox, Docker, dual boot or separate Linux installation is required.

### 1. Get BrowserOS

**Option A — Download ZIP (no Git required)**

1. Go to [the BrowserOS GitHub repository](https://github.com/gourab-builds/browseros).
2. Select **Code → Download ZIP**, or use [the direct ZIP download](https://github.com/gourab-builds/browseros/archive/refs/heads/main.zip).
3. Extract the ZIP to a folder on your computer.
4. Open the extracted `browseros-main` folder. You should see `setup.py`, `site/` and this README.

**Option B — Clone with Git**

```sh
git clone https://github.com/gourab-builds/browseros.git
cd browseros
```

### 2. Start BrowserOS

Open a terminal in the extracted/cloned folder (in VS Code, choose **File → Open Folder**, then **Terminal → New Terminal**).

| Operating system | Run |
| --- | --- |
| macOS | `python3 setup.py` or `./START-MAC.command` |
| Windows | `py -3 setup.py` (or `python setup.py`) |
| Linux | `python3 setup.py` |

The first launch downloads and SHA-256 verifies the official guest kernel and firmware. It then starts a local file server and opens **http://127.0.0.1:8766/**. Leave the terminal running; use Ctrl+C to stop it when finished.

### 3. Boot and use Linux

1. If you're new, open **How to use** for the guided walkthrough. Then select **Boot Linux** and wait for the **Linux online** indicator.
2. Click inside the terminal or the command bar; type a Linux command and press Enter.
3. Use the System, Files & processes, Linux lab and Settings tabs to explore the guest.
4. Select Pause/Resume or Restart as needed. Power off releases the guest's memory.
5. To keep your guest files, download a machine-state snapshot before closing the page. Restore from Settings after powering off, using the same release and RAM size.

Try these real guest commands:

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

### 4. Run offline or customize startup

After one successful setup, all local guest files are available on your computer:

```sh
python3 setup.py --no-download
```

Other useful flags:

- `--no-open`: start the server without opening the browser.
- `--port 8767`: change the port if 8766 is occupied.
- `--prepare-only`: download and verify assets without starting the server.

### Troubleshooting

| Issue | Try |
| --- | --- |
| Python not found | Install Python 3 or use the Windows `py -3` launcher. |
| Port is already in use | Run `python3 setup.py --port 8767` and open the printed URL. |
| Boot image can't be downloaded | Retry with internet access. On the hosted site, use Settings to select a downloaded official kernel image. |
| Terminal seems unresponsive | Check the status; click Resume if paused, then focus the console or command bar. |
| Guest files missing after restart | Restart resets guest memory. Restore a saved snapshot if you have one. |
| Browser limits execution | Try a current browser, close memory-heavy tabs, or choose 64 MB RAM before boot. |

## Use cases

- Learning Linux shell commands, processes, files, and operating-system fundamentals without touching your host OS.
- Classroom demonstrations of CPU emulation, WebAssembly, serial devices and client-side execution.
- Experimenting with BusyBox scripting and simple Linux tasks in a disposable guest.
- Practicing command-line workflows, saving a machine snapshot, and comparing system resource usage.

> **Note:** This is a lightweight educational guest rather than a full desktop distribution or Internet-connected shell. Host files are not mounted, and a guest network relay is not configured.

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
