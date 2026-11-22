"use client";

import { Suspense, useEffect, useRef } from "react";
import { usePathname, useRouter } from "next/navigation";
import { createAgencyWorkspace } from "./workspace-engine.mjs";

type Workspace = ReturnType<typeof createAgencyWorkspace>;

function OrgScreenContent() {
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
  }, [router]);
  useEffect(() => {
    workspace.current?.updatePath(pathname);
  }, [pathname]);
  return (
    <div className="org-workspace" ref={root}>
      <p role="status">기관 업무 공간을 불러오는 중입니다.</p>
    </div>
  );
}

export function OrgScreen() {
  return (
    <Suspense
      fallback={
        <div className="org-workspace">
          <p role="status">기관 업무 공간을 불러오는 중입니다.</p>
        </div>
      }
    >
      <OrgScreenContent />
    </Suspense>
  );
}
