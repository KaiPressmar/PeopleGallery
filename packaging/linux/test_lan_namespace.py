"""Exercise live xtables only in a fresh private CI network namespace."""

import argparse
import os
import socket
import subprocess
import time
from pathlib import Path
from unittest.mock import patch

import lan_firewall as helper


def check(backend: str):
    # This script is deliberately ineligible on the host network, including
    # when launched manually as root or in a container sharing PID 1's network.
    if Path("/proc/self/ns/net").samefile("/proc/1/ns/net") or socket.if_nameindex() != [(1, "lo")]:
        raise RuntimeError("Run under unshare --net on a disposable test VM")
    subprocess.run(["/usr/sbin/ip", "link", "set", "lo", "up"], check=True)

    def iptables(*args):
        return helper.invoke(backend, *args)

    # Reproduce the UFW input jump topology without changing any system
    # configuration files, services, alternatives, sysctls or host policies.
    iptables("-P", "INPUT", "DROP")
    for chain in ("ufw-before-input", "ufw-user-input", "ufw-after-input"):
        iptables("-N", chain)
    iptables("-A", "INPUT", "-j", "ufw-before-input")
    iptables("-A", "ufw-before-input", "-j", "ufw-user-input")
    iptables("-A", "INPUT", "-j", "ufw-after-input")
    iptables("-A", "ufw-user-input", "-s", "127.0.0.2", "-j", "DROP")
    iptables("-A", "ufw-after-input", "-s", "127.0.0.3", "-j", "DROP")
    helper.check_policy(backend)
    baseline = iptables("-S")

    address = ("127.0.0.1", helper.PORT)
    with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as receiver:
        receiver.bind(address)
        receiver.settimeout(0.3)

        def probe(source, expected):
            with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender:
                sender.bind((source, 0))
                sender.sendto(b"probe", address)
                try:
                    received = receiver.recvfrom(128) == (b"probe", sender.getsockname())
                except TimeoutError:
                    received = False
                if received != expected:
                    raise RuntimeError(f"Unexpected result for {source}: received={received}")

        probe("127.0.0.4", False)
        for expired in (False, True):
            with patch.object(time, "time", return_value=time.time() - (120 if expired else 0)):
                args = helper.allowance(address[0], "lo", "127.0.0.0/24", "face-manager-test")
            iptables("-A", helper.CHAIN, *args)
            iptables("-C", helper.CHAIN, *args)
            probe("127.0.0.2", False)
            probe("127.0.0.3", False)
            probe("127.0.1.1", False)
            probe("127.0.0.4", not expired)
            iptables("-D", helper.CHAIN, *args)
            if iptables("-S") != baseline:
                raise RuntimeError("Rules differ after cleanup")
            probe("127.0.0.4", False)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("backend", choices=("nft", "legacy"))
    if os.geteuid() != 0:
        parser.error("Use a disposable CI VM")
    check("/usr/sbin/iptables-" + parser.parse_args().backend)
