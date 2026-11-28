"use client";
import { createContext, useContext } from "react";
export type DesktopApiContextValue = {
  audience: "org" | "business";
  api: boolean;
  hasSession: boolean;
  registrationPending: boolean;
  sessionError: string | null;
  draftScope?: string;
};
const context = createContext<DesktopApiContextValue>({
  audience: "org",
  api: false,
  hasSession: false,
  registrationPending: false,
  sessionError: null,
});
export const useDesktopApi = () => useContext(context);
export function DesktopApiProvider({
  value,
  children,
}: {
  value: DesktopApiContextValue;
  children: React.ReactNode;
}) {
  return <context.Provider value={value}>{children}</context.Provider>;
}
