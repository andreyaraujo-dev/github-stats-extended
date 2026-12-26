import { handleRequest } from "../src/handler.js";

export function GET(request: Request): Promise<Response> {
  return handleRequest(request);
}
