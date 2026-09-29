import DateTimePicker from "@react-native-community/datetimepicker";
import { useState } from "react";
import { Platform } from "react-native";
import { Action, Copy, Field } from "./ui";
export function DateField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: Date;
  onChange: (date: Date) => void;
}) {
  const [mode, setMode] = useState<"date" | "time" | null>(null);
  const [text, setText] = useState(value.toLocaleString());
  if (Platform.OS === "web")
    return (
      <Field
        label={`${label} (local date and time)`}
        value={text}
        onChangeText={(s) => {
          setText(s);
          const date = new Date(s);
          if (!Number.isNaN(date.getTime())) onChange(date);
        }}
        onBlur={() => {
          const date = new Date(text);
          if (Number.isNaN(date.getTime())) setText(value.toLocaleString());
        }}
      />
    );
  return (
    <>
      <Copy>
        {label}: {value.toLocaleString()}
      </Copy>
      <Action
        secondary
        title={`Choose ${label.toLowerCase()} date`}
        onPress={() => setMode("date")}
      />
      <Action
        secondary
        title={`Choose ${label.toLowerCase()} time`}
        onPress={() => setMode("time")}
      />
      {mode && (
        <DateTimePicker
          value={value}
          mode={mode}
          onChange={(_, date) => {
            setMode(null);
            if (date) onChange(date);
          }}
        />
      )}
    </>
  );
}
