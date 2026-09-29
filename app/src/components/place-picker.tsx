import { useState } from "react";
import { Linking, Text } from "react-native";
import { api } from "@/lib/api";
import { useArea } from "@/context/area";
import { Action, Card, Copy, Field, Notice, colors, useAction } from "./ui";
export type Place = {
  id: string;
  name: string;
  address: string;
  latitude: number;
  longitude: number;
  distanceMiles: number;
  url: string;
};
export function PlacePicker({
  onSelect,
}: {
  onSelect: (place: Place) => void;
}) {
  const { area, miles } = useArea();
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{
    places: Place[];
    attribution: string;
    attributionUrl: string;
  } | null>(null);
  const { run, busy, message } = useAction();
  return (
    <>
      <Field
        label="Business or public place"
        placeholder="Starbucks, a park, a library…"
        value={query}
        onChangeText={(value) => {
          setQuery(value);
          setResult(null);
        }}
        maxLength={100}
      />
      <Action
        disabled={busy || !area || query.trim().length < 2}
        title={busy ? "Finding nearby places…" : "Search nearby places"}
        onPress={() =>
          run(async () => {
            setResult(null);
            const params = new URLSearchParams({
              q: query.trim(),
              lat: String(area!.latitude),
              lng: String(area!.longitude),
              miles: String(miles),
            });
            setResult(await api(`/locations/places?${params}`));
          })
        }
      />
      <Notice message={message} />
      {result && (
        <>
          {!result.places.length && (
            <Copy>
              No matching places within {miles} miles. Try a wider radius or
              another name.
            </Copy>
          )}
          {result.places.map((place) => (
            <Card key={place.id}>
              <Text
                style={{ fontSize: 20, color: colors.ink, fontWeight: "600" }}
              >
                {place.name}
              </Text>
              <Copy>{place.address}</Copy>
              <Copy>
                {place.distanceMiles.toFixed(1)} mi from your search area
              </Copy>
              <Action
                secondary
                disabled={busy}
                title="View on OpenStreetMap"
                onPress={() =>
                  run(async () => {
                    await Linking.openURL(place.url);
                  })
                }
              />
              <Action title="Meet here" onPress={() => onSelect(place)} />
            </Card>
          ))}
          <Text
            accessibilityRole="link"
            style={{ color: colors.muted, fontSize: 12 }}
            onPress={() => void Linking.openURL(result.attributionUrl)}
          >
            {result.attribution}
          </Text>
          <Copy>
            Up to 50 matches, nearest first. Some businesses or addresses may be
            missing from OpenStreetMap.
          </Copy>
        </>
      )}
    </>
  );
}
