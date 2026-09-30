import { useCallback, useRef, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import {
  Action,
  Copy,
  Field,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { AreaPicker, RadiusPicker } from "@/components/area";
import { PlacePicker, type Place } from "@/components/place-picker";
import { useArea } from "@/context/area";
import { DateField } from "@/components/date-field";
import { api } from "@/lib/api";
export default function Create() {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const { area, miles } = useArea();
  const [place, setPlace] = useState<Place | null>(null);
  const [editingArea, setEditingArea] = useState(!area);
  const [spots, setSpots] = useState("");
  const [start, setStart] = useState(() => new Date(Date.now() + 3600000));
  const [end, setEnd] = useState(() => new Date(Date.now() + 7200000));
  const scheduleEdited = useRef(false);
  const freshTimes = useCallback(() => {
    const now = Date.now();
    setStart(new Date(now + 3600000));
    setEnd(new Date(now + 7200000));
  }, []);
  useFocusEffect(
    useCallback(() => {
      // Refresh defaults on returning to this tab, but never move a user's chosen time.
      if (!scheduleEdited.current) freshTimes();
    }, [freshTimes]),
  );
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
      <Heading>Where are we meeting?</Heading>
      {place ? (
        <>
          <Copy>{place.name}</Copy>
          <Copy>{place.address}</Copy>
          <Copy>
            This is the public meeting location shown to other members.
          </Copy>
          <Action
            secondary
            title="Choose a different place"
            onPress={() => setPlace(null)}
          />
        </>
      ) : (
        <>
          {(!area || editingArea) && (
            <AreaPicker onChange={() => setEditingArea(false)} />
          )}
          {area && (
            <>
              <Copy>Searching near {area.label}</Copy>
              <Action
                secondary
                title={
                  editingArea ? "Keep this area" : "Change ZIP or location"
                }
                onPress={() => setEditingArea(!editingArea)}
              />
              <RadiusPicker />
              <PlacePicker
                key={`${area.latitude}:${area.longitude}:${miles}`}
                onSelect={setPlace}
              />
            </>
          )}
        </>
      )}
      <DateField
        label="Start"
        value={start}
        onChange={(date) => {
          scheduleEdited.current = true;
          setStart(date);
        }}
      />
      <DateField
        label="End"
        value={end}
        onChange={(date) => {
          scheduleEdited.current = true;
          setEnd(date);
        }}
      />
      <Action
        secondary
        title="Reset times: start in one hour"
        onPress={() => {
          scheduleEdited.current = false;
          freshTimes();
        }}
      />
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
            if (!title.trim())
              throw new Error("Enter a title for your hangout.");
            if (!Number.isFinite(start.getTime()))
              throw new Error("Choose a valid start date and time.");
            if (!Number.isFinite(end.getTime()))
              throw new Error("Choose a valid end date and time.");
            if (start.getTime() <= Date.now())
              throw new Error(
                "Your start time has passed. Choose a future time or tap ‘Reset times: start in one hour’.",
              );
            if (end <= start)
              throw new Error("Choose an end time after the start time.");
            if (!place)
              throw new Error(
                "Search for a place and choose a location to meet.",
              );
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
              placeName: place.name.slice(0, 120),
              meetingAddress: place.address.slice(0, 500),
              placeId: place.id,
              latitude: place.latitude,
              longitude: place.longitude,
              startsAt: start.toISOString(),
              endsAt: end.toISOString(),
              maxSpots,
            });
            setTitle("");
            setDescription("");
            setPlace(null);
            setSpots("");
            scheduleEdited.current = false;
            freshTimes();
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
