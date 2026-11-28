"use client";
import { createContext, useContext } from "react";
import type { AuthMode } from "./contracts";
export const SeniorAuthContext = createContext({
  mode: "demo" as AuthMode,
  hasSession: false,
  registrationPending: false,
  sessionError: null as string | null,
  allowTestPhones: false,
});
export const useSeniorAuth = () => useContext(SeniorAuthContext);
export function SeniorAuthProvider({
  value,
  children,
}: {
  value: {
    mode: AuthMode;
    hasSession: boolean;
    registrationPending: boolean;
    sessionError: string | null;
    allowTestPhones: boolean;
  };
  children: React.ReactNode;
}) {
  return (
    <SeniorAuthContext.Provider value={value}>
      {children}
    </SeniorAuthContext.Provider>
  );
}
