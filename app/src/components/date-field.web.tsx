import { useId } from "react";
import { colors } from "./ui";

function localInputValue(date: Date) {
  if (!Number.isFinite(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
}) {
  const id = useId();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
      <label
        htmlFor={id}
        style={{ color: colors.ink, fontSize: 14, fontWeight: 600 }}
      >
        {label} (your local time)
      </label>
      <input
        id={id}
        type="datetime-local"
        required
        value={localInputValue(value)}
        onChange={(event) => onChange(new Date(event.target.value))}
        style={{
          boxSizing: "border-box",
          width: "100%",
          minWidth: 0,
          minHeight: 48,
          padding: 14,
          border: `1px solid ${colors.border}`,
          borderRadius: 12,
          background: "white",
          color: colors.ink,
          font: "inherit",
          fontSize: 16,
        }}
      />
    </div>
  );
}
