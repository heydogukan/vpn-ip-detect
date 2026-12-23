# VPN IP Detect

Open-source IPv4 and IPv6 lookup for known VPN exit networks and datacenter IP ranges. It uses X4BNet's lists and works in Node.js, browsers, and Workers without dependencies.

[Try IP Check in your browser](https://api.dogukan.xyz/ip-check) or call the free JSON endpoint:

```sh
curl https://api.dogukan.xyz/v1/ip-check/192.0.2.1
```

## Run locally

Requires Node.js 22 or later.

```sh
node build-data.mjs snapshot.json
node serve.mjs snapshot.json
curl http://127.0.0.1:8080/v1/ip-check/192.0.2.1
```

```json
{"vpn":false,"datacenter":false,"unlisted":true}
```

`vpn` and `datacenter` are independent list matches. `unlisted` means neither list matched. It does not establish the IP's network type or prove it is not a VPN. IPv4-mapped IPv6 addresses use the IPv4 lists.

`GET` and `HEAD` are supported. Invalid addresses return `400`, and unsupported methods return `405`. The example server binds to loopback. To expose it publicly, put it behind a TLS reverse proxy and apply your own rate limit.

## Data and embedding

`node build-data.mjs snapshot.json` reads one Git revision of the four upstream lists, validates them and writes a snapshot. To use local source files instead, pass a second argument pointing to a directory with `vpn/ipv4.txt`, `vpn/ipv6.txt`, `datacenter/ipv4.txt` and `datacenter/ipv6.txt`. You can store the output wherever you host the service.

Import `checkIp(address, snapshot)` from `core.mjs` for library use. It returns the same three fields, or `null` for invalid input.

`node --test test.mjs` runs the regression checks.

## Attribution

Code: MIT. IP Check downloads only [X4BNet/lists_vpn](https://github.com/X4BNet/lists_vpn#license), whose published lists are MIT. X4BNet uses [IPLocate.io](https://www.iplocate.io) as an upstream [ASN data source](https://github.com/iplocate/ip-address-databases) under CC BY-SA 4.0. The snapshot consolidates CIDRs into sorted intervals. Include the upstream copyright and license notices and retain the applicable database terms if you redistribute a snapshot.
