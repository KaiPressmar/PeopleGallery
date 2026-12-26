"""Network consent and temporary firewall ownership without live OS changes."""

import asyncio
import importlib.util
import ipaddress
import json
import os
import socket
import struct
import subprocess
import sys
import unittest
from contextlib import ExitStack, redirect_stdout
from io import StringIO
from pathlib import Path
from unittest.mock import AsyncMock, Mock, call, patch

from backend import lan_network as net


LAN = ipaddress.IPv4Interface("192.168.4.5/24")
PROFILE = {"networkId": "home", "public": False, "setupAvailable": True}


class NetworkLeaseTests(unittest.IsolatedAsyncioTestCase):
    async def test_unconfirmed_changed_public_or_locked_network_never_starts_setup(self):
        cases = [
            (PROFILE, None, True, "networkChanged"),
            (PROFILE, "previous-home", True, "networkChanged"),
            ({**PROFILE, "public": True}, "home", True, "publicNetwork"),
            (PROFILE, "home", False, "networkLocked"),
            ({**PROFILE, "blocked": True}, "home", True, "networkPolicy"),
            ({**PROFILE, "setupAvailable": False}, "home", True, "setupFailed"),
        ]
        for profile, identity, unlocked, reason in cases:
            with (
                self.subTest(reason=reason, identity=identity),
                patch.object(net, "describe_network", return_value=profile),
                patch.object(net, "_unlocked", return_value=unlocked),
                patch.object(asyncio, "create_subprocess_exec", new_callable=AsyncMock) as spawn,
            ):
                with self.assertRaisesRegex(ValueError, reason):
                    await net.open_network(LAN, net.MANAGED_PORT, identity, True)
                spawn.assert_not_awaited()

    async def test_monitor_ends_lease_when_desktop_locks_without_running_a_helper(self):
        with (
            patch.object(net, "describe_network", return_value=PROFILE),
            patch.object(net, "_unlocked", side_effect=[True, False]),
            patch.object(asyncio, "create_subprocess_exec", new_callable=AsyncMock) as spawn,
        ):
            lease = await net.open_network(LAN, 49999, "home", False)
            self.addAsyncCleanup(lease.close)
            self.assertTrue(lease.valid())
            await asyncio.wait_for(lease.monitor, timeout=5)
            self.assertFalse(lease.valid())
            spawn.assert_not_awaited()

    async def test_network_change_during_consent_closes_unconfirmed_helper(self):
        process = Mock(returncode=None, wait=AsyncMock())
        process.stdout.readline = AsyncMock(return_value=f"{LAN}\n".encode())
        with (
            patch.object(net, "describe_network", side_effect=[PROFILE, {**PROFILE, "networkId": "away"}]),
            patch.object(net, "_unlocked", return_value=True),
            patch.object(asyncio, "create_subprocess_exec", new_callable=AsyncMock, return_value=process),
        ):
            with self.assertRaisesRegex(ValueError, "networkChanged"):
                await net.open_network(LAN, net.MANAGED_PORT, "home", True)
        process.stdin.write.assert_not_called()
        process.stdin.close.assert_called_once()
        process.wait.assert_awaited_once()

    async def test_completed_setup_supervises_helper_and_releases_it_on_close(self):
        process = Mock(returncode=None, wait=AsyncMock())
        process.stdout.readline = AsyncMock(side_effect=[f"{LAN}\n".encode(), b"ready\n"])
        with (
            patch.object(net, "describe_network", return_value=PROFILE),
            patch.object(net, "_unlocked", return_value=True),
            patch.object(asyncio, "create_subprocess_exec", new_callable=AsyncMock, return_value=process),
        ):
            lease = await net.open_network(LAN, net.MANAGED_PORT, "home", True)
            try:
                self.assertTrue(lease.valid())
                process.stdin.write.assert_called_once_with(b"Y")
                process.returncode = 1
                self.assertFalse(lease.valid())
            finally:
                await lease.close()
        process.stdin.close.assert_called_once()
        process.wait.assert_awaited_once()
        self.assertFalse(lease.valid())


class FirewallHelperTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        source = Path(__file__).resolve().parents[2] / "packaging/linux/lan_firewall.py"
        spec = importlib.util.spec_from_file_location("test_packaged_lan_firewall", source)
        cls.helper = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(cls.helper)

    def run_helper(self, confirmation: bytes, *, package=None, carrier=None):
        helper = self.helper
        host, subnet, interface = str(LAN.ip), str(LAN.network), "wlan0"
        with ExitStack() as stack:
            stack.enter_context(patch.object(helper.sys, "argv", ["lan-firewall"]))
            stack.enter_context(patch.object(helper.os, "geteuid", create=True, return_value=0))
            stack.enter_context(patch.dict(helper.os.environ, {"PKEXEC_UID": "1000"}))
            stack.enter_context(patch.object(helper.signal, "signal"))
            stack.enter_context(patch.object(helper, "desktop_socket", return_value=(host, "socket-inode")))
            stack.enter_context(patch.object(helper, "scope", return_value=(interface, subnet)))
            stack.enter_context(patch.object(helper, "installation", side_effect=package, return_value="package"))
            stack.enter_context(patch.object(helper, "firewall", return_value=helper.IPTABLES))
            stack.enter_context(patch.object(helper.Path, "read_text", side_effect=carrier, return_value="0"))
            stack.enter_context(patch.object(helper.time, "clock_gettime", create=True, return_value=0))
            stack.enter_context(patch.object(helper.time, "CLOCK_BOOTTIME", create=True, new=1))
            stack.enter_context(patch.object(helper.time, "monotonic", return_value=1))
            readable = ([0], [], [])
            waits = [readable, ([], [], []), readable] if package or carrier else [readable, readable]
            stack.enter_context(patch.object(helper.select, "select", side_effect=waits))
            stack.enter_context(patch.object(helper.os, "read", return_value=confirmation))
            # No iptables, network introspection, or other subprocess can run.
            command = stack.enter_context(patch.object(helper.subprocess, "run"))
            command.return_value.stdout = b"-P INPUT DROP\n"
            output = stack.enter_context(redirect_stdout(StringIO()))
            result = helper.main()
            return result, output.getvalue().splitlines(), command.call_args_list

    def test_denial_changes_no_rule(self):
        result, output, commands = self.run_helper(b"")
        self.assertNotEqual(result, 0)
        self.assertEqual(output, [str(LAN)])
        self.assertEqual(commands, [])

    def test_confirmed_rule_has_expiry_and_is_removed_verbatim_after_disconnect(self):
        result, output, commands = self.run_helper(b"Y")
        self.assertEqual(result, 0)
        self.assertEqual(output, [str(LAN), "ready"])
        self.assertEqual([cmd.args[0][3] for cmd in commands], ["-S", "-C", "-C", "-A", "-C", "-D"])
        args = commands[3].args[0]
        self.assertEqual(args[:5], [self.helper.IPTABLES, "-w", "2", "-A", "INPUT"])
        self.assertEqual(commands[4].args[0], [*args[:3], "-C", *args[4:]])
        values = {key: args[args.index(key) + 1] for key in ["-i", "-s", "-d", "-p", "--dport", "-j"]}
        self.assertEqual(
            values,
            {
                "-i": "wlan0",
                "-s": str(LAN.network),
                "-d": str(LAN.ip),
                "-p": "udp",
                "--dport": str(net.MANAGED_PORT),
                "-j": "ACCEPT",
            },
        )
        self.assertIn("--datestart", args)
        self.assertIn("--datestop", args)
        removal = [*args[:3], "-D", *args[4:]]
        self.assertEqual(commands[-1], call(removal, **commands[3].kwargs))

    def test_package_or_carrier_change_releases_only_own_rule(self):
        for changed in ({"package": [1, 1, 2]}, {"carrier": ["0", "0", "1"]}):
            with self.subTest(changed=changed):
                _, _, commands = self.run_helper(b"Y", **changed)
                self.assertEqual(commands[-1].args[0][3], "-D")
                self.assertEqual(commands[-1].args[0][4:], commands[3].args[0][4:])

    def test_no_exception_without_active_ufw_and_drop_default(self):
        with patch.object(self.helper, "invoke", return_value=b"-P INPUT ACCEPT") as invoke:
            with self.assertRaises(ValueError):
                self.helper.check_policy("iptables")
            invoke.assert_called_once_with("iptables", "-S", "INPUT")
        with patch.object(
            self.helper, "invoke", side_effect=[b"-P INPUT DROP", b"", subprocess.CalledProcessError(1, "iptables")]
        ) as invoke:
            with self.assertRaises(subprocess.CalledProcessError):
                self.helper.check_policy("iptables")
            self.assertEqual(invoke.call_args.args, ("iptables", "-C", "ufw-before-input", "-j", "ufw-user-input"))


class WindowsListenerTests(unittest.TestCase):
    def test_only_read_effective_profile_and_reject_incomplete_policy_results(self):
        data = {"id": "guid", "index": 3, "private": True, "blocked": False, "name": "Büro"}
        with patch.dict(os.environ, {"SystemRoot": "Windows"}), patch.object(net, "_output") as output:
            output.return_value = json.dumps(data)
            self.assertEqual(net._windows_profile(LAN), data)
            command = output.call_args.args[-1]
            self.assertIn("Get-NetAdapter -Physical", command)
            self.assertIn("Get-NetFirewallProfile -PolicyStore ActiveStore -Name Private", command)
            self.assertNotIn("New-NetFirewallRule", command)
            for field in ("index", "blocked", "name", "id"):
                output.return_value = json.dumps({key: value for key, value in data.items() if key != field})
                with self.assertRaisesRegex(ValueError, "networkChanged"):
                    net._windows_profile(LAN)

    def test_interface_is_exclusive_before_bind_and_option_error_closes_socket(self):
        with (
            patch.object(net, "_adapter", return_value="Ethernet"),
            patch.object(net, "_windows_index", return_value=9),
            patch.object(socket, "SO_EXCLUSIVEADDRUSE", -5, create=True),
            patch.object(socket, "socket") as create,
        ):
            sock = net.bind_windows_listener(LAN, 0)
            self.assertEqual(
                sock.method_calls,
                [
                    call.setsockopt(socket.SOL_SOCKET, -5, 1),
                    call.setsockopt(socket.IPPROTO_IP, 28, 1),
                    call.setsockopt(socket.IPPROTO_IP, 29, struct.pack("=I", 9)),
                    call.setsockopt(socket.IPPROTO_IP, 31, struct.pack("!I", 9)),
                    call.setblocking(False),
                    call.bind((str(LAN.ip), 0)),
                ],
            )
            create.return_value.reset_mock()
            create.return_value.setsockopt.side_effect = OSError("unsupported")
            with self.assertRaises(OSError):
                net.bind_windows_listener(LAN, 0)
            create.return_value.bind.assert_not_called()
            create.return_value.close.assert_called_once()

    @unittest.skipUnless(sys.platform == "win32", "Windows Winsock acceptance")
    def test_winsock_exclusive_receive_and_crash_cleanup_on_loopback(self):
        code = (
            "from backend.lan_network import bind_windows_listener, ipaddress;"
            "s=bind_windows_listener(ipaddress.IPv4Interface('127.0.0.1/8'),0);"
            "print(s.getsockname()[1],flush=True);s.settimeout(10);"
            "print(s.recv(4).decode(),flush=True);s.recv(1)"
        )
        with subprocess.Popen([sys.executable, "-c", code], stdout=subprocess.PIPE, text=True) as child:
            try:
                address = ("127.0.0.1", int(child.stdout.readline()))
                with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as sender:
                    sender.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
                    with self.assertRaises(OSError):
                        sender.bind(address)
                    sender.sendto(b"ping", address)
                    self.assertEqual(child.stdout.readline().strip(), "ping")
            finally:
                child.kill()
                child.wait(timeout=10)
        with socket.socket(socket.AF_INET, socket.SOCK_DGRAM) as successor:
            successor.bind(address)
