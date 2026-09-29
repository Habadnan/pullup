import { useState } from "react";
import { router } from "expo-router";
import {
  Action,
  Copy,
  Field,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { AreaPicker, type Area } from "@/components/area";
import { DateField } from "@/components/date-field";
import { api } from "@/lib/api";
export default function Create() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [place, setPlace] = useState("");
  const [area, setArea] = useState<Area | null>(null);
  const [spots, setSpots] = useState("");
  const [start, setStart] = useState(() => new Date(Date.now() + 3600000));
  const [end, setEnd] = useState(() => new Date(Date.now() + 7200000));
  const { run, busy, message } = useAction();
  return (
    <Screen>
      <Heading>What’s the plan?</Heading>
      <Copy>
        Choose a public meeting place. Its location will be visible to other
        members.
      </Copy>
      <Field
        label="Title"
        value={title}
        onChangeText={setTitle}
        maxLength={80}
        placeholder="What are you doing?"
      />
      <Field
        label="Description (optional)"
        value={description}
        onChangeText={setDescription}
        multiline
        maxLength={500}
      />
      <Field
        label="Meeting place"
        value={place}
        onChangeText={setPlace}
        maxLength={120}
        placeholder="A recognizable public place"
      />
      <AreaPicker onChange={setArea} />
      {area && (
        <Copy>
          Meeting location: {area.latitude.toFixed(5)},{" "}
          {area.longitude.toFixed(5)}. Check this matches your meeting place.
        </Copy>
      )}
      <DateField label="Start" value={start} onChange={setStart} />
      <DateField label="End" value={end} onChange={setEnd} />
      <Field
        label="Guest spots (blank for unlimited; excludes you)"
        value={spots}
        onChangeText={setSpots}
        keyboardType="number-pad"
      />
      <Notice message={message} />
      <Action
        disabled={busy}
        title={busy ? "Creating…" : "Create hangout"}
        onPress={() =>
          run(async () => {
            if (!area) throw new Error("Choose the meeting location.");
            const maxSpots = spots.trim() ? Number(spots) : null;
            if (
              maxSpots !== null &&
              (!Number.isInteger(maxSpots) || maxSpots < 1 || maxSpots > 1000)
            )
              throw new Error(
                "Guest spots must be a whole number from 1 to 1000.",
              );
            const result = await api<{ id: string }>("/hangouts", "POST", {
              title,
              description,
              placeName: place,
              ...area,
              startsAt: start.toISOString(),
              endsAt: end.toISOString(),
              maxSpots,
            });
            setTitle("");
            setDescription("");
            setPlace("");
            setArea(null);
            setSpots("");
            router.push({
              pathname: "/hangout/[id]",
              params: { id: result.id },
            });
          })
        }
      />
    </Screen>
  );
}
