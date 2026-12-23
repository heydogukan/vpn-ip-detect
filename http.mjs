import { checkIp } from "./core.mjs";

export const endpoint = "/v1/ip-check/";

export function reply(data, status = 200, extraHeaders = {}) {
  return Response.json(data, {
    status,
    headers: {
      "access-control-allow-origin": "*",
      "x-content-type-options": "nosniff",
      "cache-control": status === 200 ? "public, max-age=300" : "no-store",
      ...extraHeaders,
    },
  });
}

export function handleIpCheck(request, snapshot) {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith(endpoint)) return reply({ error: "not_found" }, 404);
  if (request.method !== "GET" && request.method !== "HEAD") {
    return reply({ error: "method_not_allowed" }, 405, { allow: "GET, HEAD" });
  }
  let ip;
  try {
    ip = decodeURIComponent(pathname.slice(endpoint.length));
  } catch {
    return reply({ error: "invalid_ip" }, 400);
  }
  const result = checkIp(ip, snapshot);
  return result ? reply(result) : reply({ error: "invalid_ip" }, 400);
}
