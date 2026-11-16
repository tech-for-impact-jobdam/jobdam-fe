import { SeniorShell } from "@/features/senior/shell";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <SeniorShell>{children}</SeniorShell>;
}
