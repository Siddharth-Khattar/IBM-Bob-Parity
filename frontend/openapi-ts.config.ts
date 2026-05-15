// ABOUTME: @hey-api/openapi-ts config. Generates a typed client from the backend's OpenAPI schema.
// ABOUTME: Schema lives at shared/api/openapi.json; generated client lives at shared/api/generated.
import { defineConfig } from "@hey-api/openapi-ts";

const input = process.env.OPENAPI_INPUT ?? "../shared/api/openapi.json";

export default defineConfig({
  input,
  output: {
    path: "../shared/api/generated",
  },
  plugins: [
    {
      name: "@hey-api/client-fetch",
    },
    "@hey-api/typescript",
    "@hey-api/sdk",
    "@hey-api/schemas",
  ],
});
