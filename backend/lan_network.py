"""Desktop-only network consent and supervision. No firewall API on the LAN."""

import asyncio
import ctypes
import hashlib
import ipaddress
import json
import os
from pathlib import Path
import socket
import subprocess
import sys
import time

import psutil

HELPER = Path("/usr/lib/face-manager/lan-firewall")
MANAGED_PORT = 47835


def _output(*args: str) -> str:
    try:
        return subprocess.check_output(
            args,
            timeout=4,
            stderr=subprocess.DEVNULL,
            text=True,
            creationflags=subprocess.CREATE_NO_WINDOW if os.name == "nt" else 0,
        ).strip()
    except (OSError, UnicodeError, subprocess.SubprocessError) as exc:
        raise ValueError("networkChanged") from exc


def _adapter(interface: ipaddress.IPv4Interface) -> str:
    names = [
        name
        for name, addresses in psutil.net_if_addrs().items()
        if any(
            a.family == socket.AF_INET and a.address == str(interface.ip) and a.netmask == str(interface.netmask)
            for a in addresses
        )
    ]
    if len(names) != 1:
        raise ValueError("networkChanged")
    return names[0]


def _windows_profile(interface):
    # Only an IPv4Address constructed by the OS adapter selection enters this script.
    address = ipaddress.IPv4Address(interface.ip)
    command = (
        "$ErrorActionPreference='Stop';"
        f"$i=(Get-NetIPAddress -AddressFamily IPv4 -IPAddress '{address}').InterfaceIndex;"
        "$a=Get-NetAdapter -Physical | Where-Object { $_.InterfaceIndex -eq $i };"
        "$p=Get-NetConnectionProfile -InterfaceIndex $a.InterfaceIndex;"
        "@{id=[string]$a.InterfaceGuid;name=[string]$p.Name;private=([string]$p.NetworkCategory -eq 'Private')}|ConvertTo-Json -Compress"
    )
    path = Path(os.environ["SystemRoot"]) / "System32/WindowsPowerShell/v1.0/powershell.exe"
    profile = json.loads(_output(str(path), "-NoProfile", "-NonInteractive", "-Command", command))
    if not isinstance(profile, dict) or not profile.get("id") or not profile.get("name"):
        raise ValueError("networkChanged")
    return profile["name"], profile["id"], profile.get("private") is not True


def _linux_setup_available(interface):
    if not (HELPER.is_file() and Path("/usr/bin/pkexec").is_file() and interface.network.prefixlen >= 16):
        return False
    try:
        return "ENABLED=yes" in Path("/etc/ufw/ufw.conf").read_text().splitlines()
    except OSError:
        return False


def describe_network(interface: ipaddress.IPv4Interface) -> dict:
    name = _adapter(interface)
    if os.name == "nt":
        label, identity, public = _windows_profile(interface)
        setup = False  # Windows owns application consent; never add persistent per-user rules.
    elif sys.platform == "linux":
        if not name.startswith(("en", "eth", "wl")) or not Path("/sys/class/net", name, "device").exists():
            raise ValueError("networkChanged")
        label = name
        identity = ""
        if Path("/usr/bin/nmcli").exists():
            identity = _output("/usr/bin/nmcli", "-g", "GENERAL.CON-UUID", "device", "show", name)
            if identity and identity != "--":
                label = _output("/usr/bin/nmcli", "-g", "GENERAL.CONNECTION", "device", "show", name) or name
        if name.startswith("wl") and identity in ("", "--"):
            raise ValueError("networkChanged")
        # A carrier change invalidates consent even when reconnecting with the same IPv4 address.
        carrier = Path("/sys/class/net", name, "carrier_changes").read_text().strip()
        identity = f"{identity}:{carrier}"
        public = False
        setup = _linux_setup_available(interface)
    else:
        raise ValueError("networkChanged")
    # The opaque comparison key never authorizes a later share. Consent is
    # collected for every session, including networks with identical subnets.
    key = json.dumps([str(interface), name, identity, label, public])
    return {
        "networkId": hashlib.sha256(key.encode()).hexdigest(),
        "networkLabel": f"{label} · {interface.network}",
        "public": public,
        "setupAvailable": setup,
    }


def _unlocked():
    if os.name == "nt":
        user = ctypes.WinDLL("user32", use_last_error=True)
        user.OpenInputDesktop.restype = ctypes.c_void_p
        desktop = user.OpenInputDesktop(0, False, 0x0001)  # DESKTOP_READOBJECTS
        if not desktop:
            return False
        try:
            name = ctypes.create_unicode_buffer(256)
            needed = ctypes.c_uint()
            return (
                bool(
                    user.GetUserObjectInformationW(
                        ctypes.c_void_p(desktop), 2, name, ctypes.sizeof(name), ctypes.byref(needed)
                    )
                )
                and name.value.casefold() == "default"
            )
        finally:
            user.CloseDesktop(ctypes.c_void_p(desktop))
    session = _output("/usr/bin/loginctl", "show-session", "auto", "-p", "LockedHint", "-p", "Active")
    return {"Active=yes", "LockedHint=no"} <= set(session.splitlines())


def _check(interface, network_id):
    info = describe_network(interface)
    if info["public"]:
        raise ValueError("publicNetwork")
    if not network_id or info["networkId"] != network_id:
        raise ValueError("networkChanged")
    if not _unlocked():
        raise ValueError("networkLocked")
    return info


class NetworkLease:
    def __init__(self, interface, network_id):
        self.interface = interface
        self.network_id = network_id
        self.process = None
        self.monitor = None
        self.last_check = time.monotonic()

    async def allow(self):
        # The packaged root-owned helper checks the parent, socket and network
        # independently. Closing stdin is the release signal even on app crash.
        self.process = await asyncio.create_subprocess_exec(
            "/usr/bin/pkexec",
            "--disable-internal-agent",
            str(HELPER),
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=asyncio.subprocess.DEVNULL,
        )
        endpoint = await asyncio.wait_for(self.process.stdout.readline(), 85)
        if endpoint != f"{self.interface}\n".encode():
            raise ValueError("setupFailed")
        await asyncio.to_thread(_check, self.interface, self.network_id)
        self.process.stdin.write(b"Y")
        if await asyncio.wait_for(self.process.stdout.readline(), 8) != b"ready\n":
            raise ValueError("setupFailed")

    async def watch(self):
        while True:
            await asyncio.sleep(2)
            try:
                await asyncio.to_thread(_check, self.interface, self.network_id)
            except (OSError, ValueError):
                return
            self.last_check = time.monotonic()

    def valid(self):
        return (
            self.monitor is not None
            and not self.monitor.done()
            and time.monotonic() - self.last_check < 12
            and (self.process is None or self.process.returncode is None)
        )

    async def close(self):
        if self.monitor is not None:
            self.monitor.cancel()
            await asyncio.gather(self.monitor, return_exceptions=True)
            self.monitor = None
        if self.process is not None:
            self.process.stdin.close()
            try:
                await asyncio.wait_for(self.process.wait(), 6)
            except asyncio.TimeoutError:
                # A pending system prompt cannot authorize after the pipe closes.
                pass


async def open_network(interface, port, network_id, setup):
    info = await asyncio.to_thread(_check, interface, network_id)
    lease = NetworkLease(interface, network_id)
    try:
        if setup:
            if not info["setupAvailable"] or port != MANAGED_PORT:
                raise ValueError("setupFailed")
            try:
                await lease.allow()
            except (OSError, asyncio.TimeoutError) as exc:
                raise ValueError("setupFailed") from exc
        lease.last_check = time.monotonic()
        lease.monitor = asyncio.create_task(lease.watch())
        return lease
    except BaseException:
        await lease.close()
        raise
