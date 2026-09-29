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
import { AreaPicker, RadiusPicker } from "@/components/area";
import { useArea } from "@/context/area";
import { api, type Hangout } from "@/lib/api";
export default function Nearby() {
  const { area, miles } = useArea();
  const [items, setItems] = useState<Hangout[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [editing, setEditing] = useState(!area);
  const { run, busy, message } = useAction();
  const load = useCallback(async () => {
    if (!area) return;
    setLoaded(false);
    setItems([]);
    const result = await api<{ hangouts: Hangout[] }>(
      `/hangouts/nearby?lat=${area.latitude}&lng=${area.longitude}&radius=${Math.round(miles * 1609.344)}`,
    );
    setItems(result.hangouts);
    setLoaded(true);
  }, [area, miles]);
  useFocusEffect(
    useCallback(() => {
      void run(load);
    }, [load, run]),
  );
  return (
    <Screen>
      <Heading>Plans around you.</Heading>
      <Copy>Pick your area and how far you’d like to go.</Copy>
      {(editing || !area) && <AreaPicker onChange={() => setEditing(false)} />}
      {area && (
        <>
          <Copy>{area.label}</Copy>
          <Action
            secondary
            disabled={busy}
            title={editing ? "Keep this area" : "Change ZIP or location"}
            onPress={() => setEditing(!editing)}
          />
          <RadiusPicker disabled={busy} />
          <Copy>
            Within {miles} miles
            {area.zip
              ? " of your ZIP code’s approximate center"
              : " of your current location"}
            . Straight-line distance, not driving distance.
          </Copy>
          <Action
            disabled={busy}
            title={busy ? "Looking nearby…" : "Refresh hangouts"}
            onPress={() => run(load)}
          />
        </>
      )}
      <Notice message={message} />
      {loaded && !items.length && (
        <Copy>
          No hangouts within {miles} miles yet. Try a wider radius or create the
          first one.
        </Copy>
      )}
      {items.map((item) => (
        <HangoutCard key={item.id} item={item} />
      ))}
    </Screen>
  );
}
