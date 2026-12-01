"use client";
import { notFound } from "next/navigation";
import { useSeniorAuth } from "../auth/senior-context";
import { ApiJobDetail } from "./senior";
export function JobDetailMode({
  id,
  children,
}: {
  id: string;
  children?: React.ReactNode;
}) {
  if (useSeniorAuth().mode === "api") return <ApiJobDetail id={id} />;
  if (!children) notFound();
  return children;
}
