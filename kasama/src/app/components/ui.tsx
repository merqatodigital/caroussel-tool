import type { ButtonHTMLAttributes, ReactNode } from "react";

export function Hairline() {
  return <div className="h-px w-full" style={{ background: "var(--hairline)" }} />;
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return <div className="section-label">{children}</div>;
}

export function Chip({
  selected,
  children,
  ...rest
}: { selected?: boolean; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="t-ui text-left"
      style={{
        border: `1px solid ${selected ? "var(--hairline-2)" : "var(--hairline)"}`,
        borderRadius: 0,
        padding: "10px 14px",
        fontSize: 13,
        color: selected ? "var(--ember)" : "var(--ink)",
        boxShadow: selected ? "inset 0 -2px 0 var(--ember)" : "none",
        background: "transparent",
        transition: "opacity var(--dur-micro) var(--ease)",
      }}
      {...rest}
    >
      {children}
    </button>
  );
}

export function PrimaryButton({
  children,
  ...rest
}: { children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="t-ui w-full"
      style={{
        height: 52,
        background: "var(--ember)",
        color: "var(--canvas)",
        borderRadius: 8,
        fontSize: 15,
        fontWeight: 500,
        border: "none",
        transition: "opacity var(--dur-micro) var(--ease)",
      }}
      onPointerDown={(e) => ((e.currentTarget as HTMLButtonElement).style.opacity = "0.85")}
      onPointerUp={(e) => ((e.currentTarget as HTMLButtonElement).style.opacity = "1")}
      onPointerLeave={(e) => ((e.currentTarget as HTMLButtonElement).style.opacity = "1")}
      {...rest}
    >
      {children}
    </button>
  );
}

export function Segmented({
  options,
  value,
  onChange,
}: {
  options: string[];
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="flex justify-center">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          className="t-mono"
          onClick={() => onChange(o)}
          style={{
            fontSize: 13,
            padding: "12px",
            background: "transparent",
            border: "none",
            color: o === value ? "var(--ember)" : "var(--muted)",
            borderBottom:
              o === value ? "1px solid var(--ember)" : "1px solid transparent",
          }}
        >
          {o}
        </button>
      ))}
    </div>
  );
}

export function Row({
  children,
  first,
  onClick,
}: {
  children: ReactNode;
  first?: boolean;
  onClick?: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="flex items-center"
      style={{
        minHeight: 72,
        padding: "0 20px",
        borderTop: first ? "none" : "1px solid var(--hairline)",
        borderBottom: "1px solid var(--hairline)",
        opacity: 1,
        cursor: onClick ? "pointer" : undefined,
        transition: "opacity var(--dur-micro) var(--ease)",
      }}
      onPointerDown={(e) => onClick && ((e.currentTarget as HTMLDivElement).style.opacity = "0.6")}
      onPointerUp={(e) => ((e.currentTarget as HTMLDivElement).style.opacity = "1")}
      onPointerLeave={(e) => ((e.currentTarget as HTMLDivElement).style.opacity = "1")}
    >
      {children}
    </div>
  );
}
