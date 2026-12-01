"use client";
import {
  createContext,
  useContext,
  useState,
  type Dispatch,
  type SetStateAction,
} from "react";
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
type SignupDraft = {
  company: string;
  contact: string;
  email: string;
  phone: string;
  verified: boolean;
};
const emptySignupDraft: SignupDraft = {
  company: "",
  contact: "",
  email: "",
  phone: "",
  verified: false,
};
const signupContext = createContext<{
  draft: SignupDraft;
  setDraft: Dispatch<SetStateAction<SignupDraft>>;
}>({ draft: emptySignupDraft, setDraft: () => {} });
export const useDesktopSignupDraft = () => useContext(signupContext);
export function DesktopApiProvider({
  value,
  children,
}: {
  value: DesktopApiContextValue;
  children: React.ReactNode;
}) {
  const [draft, setDraft] = useState<SignupDraft>(emptySignupDraft);
  return (
    <context.Provider value={value}>
      <signupContext.Provider value={{ draft, setDraft }}>
        {children}
      </signupContext.Provider>
    </context.Provider>
  );
}
