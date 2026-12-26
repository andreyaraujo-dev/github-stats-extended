import { createServer } from "node:http";

import { handleRequest } from "./src/handler.js";

const port = Number(process.env["PORT"] ?? 3000);

createServer(async (req, res) => {
  const response = await handleRequest(
    new Request(new URL(req.url ?? "/", `http://localhost:${port}`)),
  );
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(await response.text());
}).listen(port, () => {
  console.log(`http://localhost:${port}/api?username=octocat`);
});
