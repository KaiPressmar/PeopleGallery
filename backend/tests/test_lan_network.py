"""Network consent and temporary firewall ownership without live OS changes."""

import asyncio
import importlib.util
import ipaddress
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

    def run_helper(self, confirmation: bytes):
        helper = self.helper
        host, subnet, interface = str(LAN.ip), str(LAN.network), "wlan0"
        with ExitStack() as stack:
            stack.enter_context(patch.object(helper.sys, "argv", ["lan-firewall"]))
            stack.enter_context(patch.object(helper.os, "geteuid", create=True, return_value=0))
            stack.enter_context(patch.dict(helper.os.environ, {"PKEXEC_UID": "1000"}))
            stack.enter_context(patch.object(helper.signal, "signal"))
            stack.enter_context(patch.object(helper, "desktop_socket", return_value=(host, "socket-inode")))
            stack.enter_context(patch.object(helper, "scope", return_value=(interface, subnet)))
            stack.enter_context(patch.object(helper.select, "select", return_value=([0], [], [])))
            stack.enter_context(patch.object(helper.os, "read", return_value=confirmation))
            # No iptables, network introspection, or other subprocess can run.
            command = stack.enter_context(patch.object(helper.subprocess, "run"))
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
        self.assertEqual(len(commands), 2)
        args = commands[0].args[0]
        self.assertEqual(args[:5], [self.helper.IPTABLES, "-w", "3", "-A", "ufw-user-input"])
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
        self.assertIn("--datestop", args)
        removal = [*args[:3], "-D", *args[4:]]
        self.assertEqual(commands[1], call(removal, **commands[0].kwargs))
