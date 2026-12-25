import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { pathToFileURL } from "node:url";
import { parseAddress } from "./core.mjs";

const upstream = "https://github.com/X4BNet/lists_vpn";

export function packCidrs(text, family) {
  const bits = family === 4 ? 32 : 128;
  const ranges = text.trim().split(/\r?\n/).map((line) => {
    const [address, prefix, ...extra] = line.trim().split("/");
    const parsed = parseAddress(address);
    if (parsed?.family !== family || extra.length || !/^\d{1,3}$/.test(prefix) || Number(prefix) > bits) {
      throw new Error(`Invalid IPv${family} CIDR in upstream data: ${line.slice(0, 80)}`);
    }
    const size = 1n << BigInt(bits - Number(prefix));
    const start = BigInt(`0x${parsed.hex}`);
    if (start % size !== 0n) throw new Error(`Noncanonical CIDR: ${line.slice(0, 80)}`);
    return [start, start + size - 1n];
  }).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0);

  const merged = [];
  for (const [start, end] of ranges) {
    const last = merged.at(-1);
    if (!last || start > last[1] + 1n) merged.push([start, end]);
    else if (end > last[1]) last[1] = end;
  }
  const count = merged.reduce((sum, [start, end]) => sum + end - start + 1n, 0n);
  return {
    count,
    packed: merged.flatMap((pair) => pair.map((n) => n.toString(16).padStart(bits / 4, "0"))),
  };
}

export async function buildSnapshot(destination, sourceDir) {
  const revision = sourceDir ? null : (await download(
    "https://api.github.com/repos/X4BNet/lists_vpn/commits/main"
  ).then(JSON.parse)).sha;
  if (!sourceDir && !/^[a-f0-9]{40}$/.test(revision)) throw new Error("Invalid upstream revision");
  const files = await Promise.all(["vpn", "datacenter"].flatMap((category) =>
    [4, 6].map(async (family) => {
      const path = `${category}/ipv${family}.txt`;
      const text = sourceDir
        ? await readFile(`${sourceDir}/${path}`, "utf8")
        : await download(`https://raw.githubusercontent.com/X4BNet/lists_vpn/${revision}/output/${path}`);
      const { count, packed } = packCidrs(text, family);
      if (!sourceDir && family === 4) {
        const [min, max] = category === "vpn" ? [2_000_000n, 4_000_000n] : [250_000_000n, 425_000_000n];
        if (count < min || count > max) throw new Error(`Unexpected IPv4 coverage for ${category}: ${count}`);
      }
      return { category, family, packed };
    })
  ));
  const snapshot = { source: upstream, revision, vpn: {}, datacenter: {} };
  for (const { category, family, packed } of files) snapshot[category][family] = packed;
  await mkdir(dirname(destination), { recursive: true });
  await writeFile(`${destination}.tmp`, JSON.stringify(snapshot));
  await rename(`${destination}.tmp`, destination);
}

async function download(url) {
  const headers = {};
  if (url.startsWith("https://api.github.com/") && process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }
  for (let attempt = 1; attempt <= 3; attempt++) {
    const response = await fetch(url, { headers, signal: AbortSignal.timeout(30_000) });
    if (response.ok) return response.text();
    if (attempt === 3 || (response.status !== 403 && response.status !== 429 && response.status < 500)) {
      throw new Error(`Upstream request failed (${response.status}): ${url}`);
    }
    await new Promise((resolve) => setTimeout(resolve, 1000 * attempt));
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , destination, sourceDir] = process.argv;
  if (!destination) throw new Error("Usage: node build-data.mjs <destination> [local-output-dir]");
  await buildSnapshot(destination, sourceDir);
}
