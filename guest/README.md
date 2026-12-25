# Local guest assets

Running `python3 setup.py` fetches and verifies the upstream Buildroot Linux 6.8.12 image, SeaBIOS, and VGA firmware, then serves the local site. Locally downloaded guest binaries are not part of the public repository or production deployment. The public site loads the pinned-hash guest image and firmware from the documented public sources at boot.
