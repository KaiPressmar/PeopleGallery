#!/usr/bin/python3 -IS
"""Root-owned pkexec entry. No shell, user imports, variable commands or rule input.

Derive the single UDP socket from the invoking desktop process and the network
from the kernel. Append after all INPUT rules so existing explicit denies stay authoritative.
The time match also expires if this process itself is killed.
"""

import ipaddress
import json
import os
import re
import secrets
import select
import signal
import socket
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

PORT = 47835
IPTABLES = "/usr/sbin/iptables"
HELPER = Path("/usr/lib/face-manager/lan-firewall")
LAUNCHER = Path("/opt/face-manager/launch.py")
CHAIN = "INPUT"
NETWORKS = tuple(ipaddress.ip_network(cidr) for cidr in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"))


def desktop_socket(pid, uid):
    process = Path(f"/proc/{pid}")
    if process.stat().st_uid != uid or uid == 0 or not (process / "exe").samefile("/usr/bin/python3"):
        raise ValueError
    args = (process / "cmdline").read_bytes().split(b"\0")
    if args[:3] != [b"/usr/bin/python3", b"-I", bytes(LAUNCHER)]:
        raise ValueError
    sockets = set()
    for fd in (process / "fd").iterdir():
        try:
            sockets.add(os.readlink(fd))
        except FileNotFoundError:
            continue
    matches = []
    for row in Path("/proc/net/udp").read_text().splitlines()[1:]:
        fields = row.split()
        host, port = fields[1].split(":")
        if int(port, 16) == PORT and int(fields[7]) == uid and f"socket:[{fields[9]}]" in sockets:
            matches.append((socket.inet_ntoa(bytes.fromhex(host)[::-1]), fields[9]))
    (match,) = matches
    return match


def scope(host):
    data = subprocess.run(
        ["/usr/sbin/ip", "-j", "-4", "address", "show", "up"], capture_output=True, check=True, timeout=3
    )
    matches = []
    for device in json.loads(data.stdout):
        name = device["ifname"]
        if (
            not re.fullmatch(r"(?:en|eth|wl)[a-zA-Z0-9_.-]{1,13}", name)
            or not Path("/sys/class/net", name, "device").exists()
        ):
            continue
        for address in device["addr_info"]:
            if address["local"] != host:
                continue
            network = ipaddress.ip_interface(f"{host}/{address['prefixlen']}").network
            if (
                16 <= network.prefixlen <= 30
                and ipaddress.IPv4Address(host) not in (network.network_address, network.broadcast_address)
                and any(network.subnet_of(private) for private in NETWORKS)
            ):
                matches.append((name, str(network)))
    (match,) = matches
    return match


def installation():
    # dpkg replaces these files on upgrade. Stop rather than leave a rule
    # supervised by an old installation. Directory components must be trusted.
    identities = []
    for path in (HELPER, LAUNCHER):
        for entry in (path, *path.parents):
            status = entry.lstat()
            if status.st_uid != 0 or status.st_mode & 0o022 or entry.is_symlink():
                raise ValueError
        status = path.stat()
        identities.append((status.st_dev, status.st_ino))
    return identities


def firewall():
    # Keep one backend across append/check/delete, even during an alternatives
    # switch. An inactive or non-standard UFW installation is not ours to edit.
    if "ENABLED=yes" not in Path("/etc/ufw/ufw.conf").read_text().splitlines():
        raise ValueError
    for backend in ("/usr/sbin/iptables-nft", "/usr/sbin/iptables-legacy"):
        if Path(backend).exists() and Path(IPTABLES).samefile(backend):
            return backend
    raise ValueError


def invoke(backend, *args):
    return subprocess.run(
        [backend, "-w", "2", *args], check=True, timeout=4, stdin=subprocess.DEVNULL, stdout=subprocess.PIPE
    ).stdout


def check_policy(backend):
    # Check actual live jumps, not just files or a stale, unreferenced chain.
    if b"-P INPUT DROP" not in invoke(backend, "-S", CHAIN).splitlines():
        raise ValueError
    invoke(backend, "-C", CHAIN, "-j", "ufw-before-input")
    invoke(backend, "-C", "ufw-before-input", "-j", "ufw-user-input")


def allowance(host, interface, subnet, tag):
    now = time.time()
    start, expiry = (
        datetime.fromtimestamp(stamp, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S") for stamp in (now - 1, now + 90)
    )
    return [
        "-i",
        interface,
        "-s",
        subnet,
        "-d",
        host,
        "-p",
        "udp",
        "--dport",
        str(PORT),
        "-m",
        "time",
        "--datestart",
        start,
        "--datestop",
        expiry,
        "-m",
        "comment",
        "--comment",
        tag,
        "-j",
        "ACCEPT",
    ]


def main():
    if len(sys.argv) != 1 or os.geteuid() != 0:
        return 1
    uid = int(os.environ["PKEXEC_UID"])
    os.environ.clear()
    os.environ.update(PATH="/usr/sbin:/usr/bin", TZ="UTC", LC_ALL="C")
    package = installation()
    backend = firewall()
    pid = os.getppid()
    host, inode = desktop_socket(pid, uid)
    interface, subnet = scope(host)
    tag = "face-manager-" + secrets.token_hex(12)
    carrier = Path("/sys/class/net", interface, "carrier_changes")
    generation = carrier.read_text()
    deadline = time.monotonic() + 3660
    suspend_offset = time.clock_gettime(time.CLOCK_BOOTTIME) - time.monotonic()
    signal.signal(signal.SIGTERM, lambda *_: sys.exit(1))
    # No caller-supplied values are interpolated into the command. Confirm
    # the observed endpoint before allowing traffic, including after Polkit delays.
    print(f"{host}/{ipaddress.ip_network(subnet).prefixlen}", flush=True)
    if not select.select([0], [], [], 5)[0] or os.read(0, 1) != b"Y":
        return 1
    rules = []
    refresh = 0
    try:
        while time.monotonic() < deadline and os.getppid() == pid and desktop_socket(pid, uid) == (host, inode):
            if (
                installation() != package
                or carrier.read_text() != generation
                or abs(time.clock_gettime(time.CLOCK_BOOTTIME) - time.monotonic() - suspend_offset) >= 0.8
            ):
                break
            if time.monotonic() >= refresh:
                if scope(host) != (interface, subnet) or firewall() != backend:
                    break
                check_policy(backend)
                if rules:
                    # An operator removing the lease ends this session.
                    invoke(backend, "-C", CHAIN, *rules[0])
                if desktop_socket(pid, uid) != (host, inode) or os.getppid() != pid:
                    break
                args = allowance(host, interface, subnet, tag)
                rules.append(args)
                invoke(backend, "-A", CHAIN, *args)
                invoke(backend, "-C", CHAIN, *args)
                if len(rules) == 1:
                    print("ready", flush=True)
                else:
                    invoke(backend, "-D", CHAIN, *rules[0])
                    rules.pop(0)
                refresh = time.monotonic() + 45
            if select.select([0], [], [], 1)[0]:
                break
    finally:
        for args in rules:
            try:
                invoke(backend, "-D", CHAIN, *args)
            except (OSError, subprocess.SubprocessError):
                # Any unmatched residue expires in the kernel without renewal.
                continue
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, KeyError, ValueError, subprocess.SubprocessError):
        sys.exit(1)
