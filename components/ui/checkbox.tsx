import type { ComponentProps, ReactNode } from "react";
import styles from "./ui.module.css";

type CheckboxProps = Omit<ComponentProps<"input">, "type" | "children"> & {
  children: ReactNode;
};

export function Checkbox({
  children,
  className = "",
  ...props
}: CheckboxProps) {
  return (
    <label className={`${styles.checkboxLabel} ${className}`}>
      <input {...props} type="checkbox" className={styles.checkbox} />
      <span>{children}</span>
    </label>
  );
}
