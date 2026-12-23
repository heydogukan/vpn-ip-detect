function ipv4(address) {
  const octets = address.split(".");
  if (octets.length !== 4 || octets.some((part) =>
    !/^(0|[1-9][0-9]{0,2})$/.test(part) || Number(part) > 255
  )) return null;

  return octets.map((part) => Number(part).toString(16).padStart(2, "0")).join("");
}

/** An address as fixed-width hex so both the browser and Worker can compare it. */
export function parseAddress(value) {
  if (typeof value !== "string" || value.length > 45) return null;
  if (!value.includes(":")) {
    const hex = ipv4(value);
    return hex === null ? null : { family: 4, hex };
  }
  if (!/^[0-9a-f:.]+$/i.test(value)) return null;

  let address = value.toLowerCase();
  if (address.includes(".")) {
    const separator = address.lastIndexOf(":") + 1;
    const hex = ipv4(address.slice(separator));
    if (hex === null) return null;
    address = `${address.slice(0, separator)}${hex.slice(0, 4)}:${hex.slice(4)}`;
  }

  const halves = address.split("::");
  if (halves.length > 2) return null;
  const left = halves[0] ? halves[0].split(":") : [];
  const right = halves[1] ? halves[1].split(":") : [];
  const missing = 8 - left.length - right.length;
  if (left.concat(right).some((part) => !/^[0-9a-f]{1,4}$/.test(part))) return null;
  if (halves.length === 1 ? missing !== 0 : missing < 1) return null;

  const hex = [...left, ...Array(missing).fill("0"), ...right]
    .map((part) => part.padStart(4, "0")).join("");
  return { family: 6, hex };
}

function includes(ranges, hex) {
  let low = 0;
  let high = ranges.length / 2 - 1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    if (hex < ranges[2 * middle]) high = middle - 1;
    else if (hex > ranges[2 * middle + 1]) low = middle + 1;
    else return true;
  }
  return false;
}

/** `null` means invalid input; unlisted means neither list matched. */
export function checkIp(value, snapshot) {
  const parsed = parseAddress(value);
  if (!parsed) return null;
  const mapped = parsed.family === 6 && parsed.hex.startsWith("00000000000000000000ffff");
  const family = mapped ? 4 : parsed.family;
  const hex = mapped ? parsed.hex.slice(24) : parsed.hex;
  const vpn = includes(snapshot.vpn[family], hex);
  const datacenter = includes(snapshot.datacenter[family], hex);
  return { vpn, datacenter, unlisted: !vpn && !datacenter };
}
