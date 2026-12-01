"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useDesktopApi } from "../service-api/desktop-context";
import { ApiDesktop } from "../service-api/desktop";
import { createAgencyWorkspace } from "./workspace-engine.mjs";

type Workspace = ReturnType<typeof createAgencyWorkspace>;

function OrgScreenContent(props: { audience?: "org" | "business" }) {
  return useDesktopApi().api ? (
    <ApiDesktop />
  ) : (
    <DemoOrgScreenContent {...props} />
  );
}
function DemoOrgScreenContent({
  audience = "org",
}: {
  audience?: "org" | "business";
}) {
  const root = useRef<HTMLDivElement>(null);
  const workspace = useRef<Workspace | null>(null);
  const pathname = usePathname();
  const router = useRouter();
  const initialPath = useRef(pathname);
  useEffect(() => {
    if (!root.current) return;
    let storage: Storage | undefined;
    try {
      storage = window.localStorage;
    } catch {
      /* The workspace reports unavailable storage. */
    }
    const app = createAgencyWorkspace(root.current, {
      audience,
      path: initialPath.current,
      storage,
      storageUnavailable: !storage,
      onNavigate: (path: string) => router.push(path, { scroll: false }),
    });
    workspace.current = app;
    return () => {
      app.dispose();
      workspace.current = null;
    };
  }, [router, audience]);
  useEffect(() => {
    workspace.current?.updatePath(pathname);
  }, [pathname]);
  return (
    <div
      className={`org-workspace${audience === "business" ? " business-workspace" : ""}`}
      ref={root}
    >
      <p role="status">
        {audience === "business"
          ? "민간 수요처 화면을 불러오는 중입니다."
          : "기관 업무 공간을 불러오는 중입니다."}
      </p>
    </div>
  );
}

export function OrgScreen({
  audience = "org",
}: {
  audience?: "org" | "business";
}) {
  return (
    <Suspense
      fallback={
        <div className="org-workspace">
          <p role="status">
            {audience === "business"
              ? "민간 수요처 화면을 불러오는 중입니다."
              : "기관 업무 공간을 불러오는 중입니다."}
          </p>
        </div>
      }
    >
      <OrgScreenContent audience={audience} />
    </Suspense>
  );
}
