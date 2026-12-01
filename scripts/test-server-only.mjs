import { mkdir, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";

const fixture = path.resolve("app/server-only-import-probe");
// Fail if another file already owns this path; never replace user code.
await mkdir(fixture);
try {
  await writeFile(
    path.join(fixture, "page.tsx"),
    `"use client";
import { beFetch } from "@/lib/server/be-fetch";
export default function Probe() {
  return <button onClick={() => beFetch("/health")}>Probe</button>;
}
`,
  );
  const result = spawnSync(
    process.execPath,
    ["node_modules/next/dist/bin/next", "build"],
    {
      encoding: "utf8",
      timeout: 180_000,
      env: { ...process.env, NEXT_TELEMETRY_DISABLED: "1" },
    },
  );
  const output = `${result.stdout ?? ""}\n${result.stderr ?? ""}`;
  if (
    result.error ||
    result.status === 0 ||
    !/server-only/.test(output) ||
    !/Client Component/.test(output)
  ) {
    throw new Error(
      "Expected Next.js to reject a Client Component importing beFetch.",
    );
  }
  console.log(
    "PASS: Next.js rejects importing beFetch from a Client Component.",
  );
} finally {
  await rm(fixture, { recursive: true });
}
