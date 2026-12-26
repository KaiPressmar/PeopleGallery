#!/usr/bin/python3 -I
"""Root-owned pkexec entry. No shell, user imports, variable commands or rule input.

Derive the single UDP socket from the invoking desktop process and the network
from the kernel. Append after existing UFW user policies, never override denies.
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
CHAIN = "ufw-user-input"
NETWORKS = tuple(ipaddress.ip_network(cidr) for cidr in ("10.0.0.0/8", "172.16.0.0/12", "192.168.0.0/16"))


def desktop_socket(pid, uid):
    process = Path(f"/proc/{pid}")
    if process.stat().st_uid != uid or uid == 0 or not (process / "exe").samefile("/usr/bin/python3"):
        raise ValueError
    args = (process / "cmdline").read_bytes().split(b"\0")
    if args[:3] != [b"/usr/bin/python3", b"-I", b"/opt/face-manager/launch.py"]:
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
            if network.prefixlen >= 16 and any(network.subnet_of(private) for private in NETWORKS):
                matches.append((name, str(network)))
    (match,) = matches
    return match


def rule(action, args):
    subprocess.run([IPTABLES, "-w", "3", action, CHAIN, *args], check=True, timeout=5, stdin=subprocess.DEVNULL)


def allowance(host, interface, subnet, tag):
    expiry = datetime.fromtimestamp(time.time() + 90, timezone.utc).strftime("%Y-%m-%dT%H:%M:%S")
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
    os.environ["PATH"] = "/usr/sbin:/usr/bin"
    pid = os.getppid()
    host, inode = desktop_socket(pid, uid)
    interface, subnet = scope(host)
    tag = "face-manager-" + secrets.token_hex(12)
    deadline = time.monotonic() + 3660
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
            if time.monotonic() >= refresh:
                if scope(host) != (interface, subnet):
                    break
                args = allowance(host, interface, subnet, tag)
                rules.append(args)
                rule("-A", args)
                if len(rules) == 1:
                    print("ready", flush=True)
                else:
                    rule("-D", rules[0])
                    rules.pop(0)
                refresh = time.monotonic() + 45
            if select.select([0], [], [], 1)[0]:
                break
    finally:
        for args in rules:
            try:
                rule("-D", args)
            except (OSError, subprocess.SubprocessError):
                # Any unmatched residue expires in the kernel without renewal.
                continue
    return 0


if __name__ == "__main__":
    try:
        sys.exit(main())
    except (OSError, KeyError, ValueError, subprocess.SubprocessError):
        sys.exit(1)
