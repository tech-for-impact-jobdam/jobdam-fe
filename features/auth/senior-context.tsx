"use client";
import { createContext, useContext } from "react";
import type { AuthMode } from "./contracts";
export const SeniorAuthContext = createContext({
  mode: "demo" as AuthMode,
  hasSession: false,
  registrationPending: false,
});
export const useSeniorAuth = () => useContext(SeniorAuthContext);
export function SeniorAuthProvider({
  value,
  children,
}: {
  value: { mode: AuthMode; hasSession: boolean; registrationPending: boolean };
  children: React.ReactNode;
}) {
  return (
    <SeniorAuthContext.Provider value={value}>
      {children}
    </SeniorAuthContext.Provider>
  );
}
