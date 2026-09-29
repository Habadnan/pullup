import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  Action,
  Copy,
  HangoutCard,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { AreaPicker, type Area } from "@/components/area";
import { api, type Hangout } from "@/lib/api";
export default function Nearby() {
  const [area, setArea] = useState<Area | null>(null);
  const [items, setItems] = useState<Hangout[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(true);
  const { run, busy, message } = useAction();
  const load = useCallback(async () => {
    if (!area) return;
    setLoaded(false);
    const result = await api<{ hangouts: Hangout[] }>(
      `/hangouts/nearby?lat=${area.latitude}&lng=${area.longitude}`,
    );
    setItems(result.hangouts);
    setLoaded(true);
  }, [area]);
  useFocusEffect(
    useCallback(() => {
      void run(load);
    }, [load, run]),
  );
  return (
    <Screen>
      <Heading>Make room for a plan.</Heading>
      <Copy>
        Hangouts within 5 km. Your search location is not saved to your profile.
      </Copy>
      {editing && (
        <AreaPicker
          onChange={(value) => {
            setItems([]);
            setLoaded(false);
            setArea(value);
            setEditing(false);
          }}
        />
      )}
      {area && (
        <>
          <Copy>
            Searching near {area.latitude.toFixed(3)},{" "}
            {area.longitude.toFixed(3)}
          </Copy>
          <Action
            secondary
            title="Change area"
            onPress={() => setEditing(!editing)}
          />
          <Action
            disabled={busy}
            title={busy ? "Looking nearby…" : "Refresh hangouts"}
            onPress={() => run(load)}
          />
        </>
      )}
      <Notice message={message} />
      {loaded && !items.length && (
        <Copy>No hangouts nearby yet. Create the first one.</Copy>
      )}
      {items.map((item) => (
        <HangoutCard key={item.id} item={item} />
      ))}
    </Screen>
  );
}
