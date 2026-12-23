import { test } from "node:test";
import assert from "node:assert/strict";
import { checkIp, parseAddress } from "./core.mjs";
import { packCidrs } from "./build-data.mjs";
import { handleIpCheck } from "./http.mjs";

const snapshot = {
  vpn: { 4: packCidrs("192.0.2.0/25\n192.0.2.128/25", 4).packed, 6: [] },
  datacenter: {
    4: packCidrs("192.0.2.0/24\n198.51.100.0/24", 4).packed,
    6: packCidrs("2001:db8::/32", 6).packed,
  },
};

test("address parsing rejects ambiguous and malformed inputs", () => {
  for (const value of ["", "010.0.0.1", "1.2.3.256", "192.0.2.1/24", "[::1]", ":::", "fe80::1%lo", "1:2:3:4:5:6:7:8::", "192.0.2.1:80"]) {
    assert.equal(parseAddress(value), null, value);
  }
  assert.equal(parseAddress("::").hex, "0".repeat(32));
  assert.equal(parseAddress("FFFF::FFFF").hex, "ffff000000000000000000000000ffff");
});

test("lookup covers both families, boundaries, overlaps and mapped IPv4", () => {
  const both = { vpn: true, datacenter: true, unlisted: false };
  assert.deepEqual(checkIp("192.0.2.0", snapshot), both);
  assert.deepEqual(checkIp("::ffff:192.0.2.255", snapshot), both);
  assert.deepEqual(checkIp("198.51.100.3", snapshot), { vpn: false, datacenter: true, unlisted: false });
  assert.deepEqual(checkIp("2001:DB8::1", snapshot), { vpn: false, datacenter: true, unlisted: false });
  assert.deepEqual(checkIp("203.0.113.1", snapshot), { vpn: false, datacenter: false, unlisted: true });
  assert.throws(() => packCidrs("192.0.2.13/24", 4));
});

test("endpoint returns the stable status and JSON shape", async () => {
  const url = "https://api.example/v1/ip-check/";
  const good = handleIpCheck(new Request(`${url}2001%3Adb8%3A%3A1`), snapshot);
  assert.equal(good.headers.get("access-control-allow-origin"), "*");
  assert.equal((await good.json()).datacenter, true);
  assert.equal(handleIpCheck(new Request(`${url}%ff`), snapshot).status, 400);
  assert.equal(handleIpCheck(new Request(`${url}192.0.2.1`, { method: "POST" }), snapshot).status, 405);
  assert.equal(handleIpCheck(new Request("https://api.example/not-found"), snapshot).status, 404);
});
