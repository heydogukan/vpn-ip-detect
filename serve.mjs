import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { handleIpCheck } from "./http.mjs";

const snapshot = JSON.parse(await readFile(process.argv[2] ?? "snapshot.json", "utf8"));
const port = Number(process.env.PORT ?? 8080);

createServer(async (request, response) => {
  const url = new URL("http://localhost");
  if (!request.url?.startsWith("/")) {
    response.writeHead(400).end();
    return;
  }
  const query = request.url.indexOf("?");
  url.pathname = query === -1 ? request.url : request.url.slice(0, query);
  const method = request.method ?? "GET";
  if (method !== "GET" && method !== "HEAD") {
    response.writeHead(405, { allow: "GET, HEAD" }).end();
    return;
  }
  const result = handleIpCheck(new Request(url, { method }), snapshot);
  response.writeHead(result.status, Object.fromEntries(result.headers));
  response.end(method === "HEAD" ? undefined : await result.text());
}).listen(port, "127.0.0.1", () => console.log(`IP Check: http://127.0.0.1:${port}`));
