"use client";

import { useState } from "react";

export default function HealthButton() {
  const [isChecking, setIsChecking] = useState(false);

  async function checkHealth() {
    setIsChecking(true);

    try {
      // Only call our Next.js route; the BE address and API key stay on the server.
      const response = await fetch("/health/backend", {
        cache: "no-store",
        signal: AbortSignal.timeout(15_000),
      });
      const health: unknown = await response.json();
      const isHealthy =
        response.ok &&
        health !== null &&
        typeof health === "object" &&
        "status" in health &&
        health.status === "ok" &&
        "backend" in health &&
        health.backend === "ok";

      window.alert(isHealthy ? "health함!" : "health 안 함!");
    } catch {
      window.alert("health 안 함!");
    } finally {
      setIsChecking(false);
    }
  }

  return (
    <button
      type="button"
      onClick={checkHealth}
      disabled={isChecking}
      aria-busy={isChecking}
      className="flex h-12 items-center justify-center rounded-full bg-foreground px-6 text-base font-medium text-background transition-colors hover:bg-[#383838] focus-visible:outline-2 focus-visible:outline-offset-4 disabled:cursor-wait disabled:opacity-60 dark:hover:bg-[#ccc]"
    >
      {isChecking ? "health 확인 중…" : "health 확인"}
    </button>
  );
}
