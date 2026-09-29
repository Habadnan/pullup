import { useState } from "react";
import * as Location from "expo-location";
import { Action, Copy, Field, Notice, useAction } from "./ui";
export type Area = { latitude: number; longitude: number };
export function AreaPicker({ onChange }: { onChange: (area: Area) => void }) {
  const [address, setAddress] = useState("");
  const [lat, setLat] = useState("");
  const [lng, setLng] = useState("");
  const [manual, setManual] = useState(false);
  const { run, busy, message } = useAction();
  return (
    <>
      <Action
        secondary
        disabled={busy}
        title="Use my current location"
        onPress={() =>
          run(async () => {
            if (
              (await Location.requestForegroundPermissionsAsync()).status !==
              "granted"
            )
              throw new Error(
                "Location access is off. You can enter an area below.",
              );
            const { coords } = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            });
            onChange(coords);
          })
        }
      />
      <Field
        label="Or search a public place / area"
        value={address}
        onChangeText={setAddress}
        placeholder="Address, city, country"
      />
      <Action
        secondary
        disabled={busy || !address.trim()}
        title="Find area"
        onPress={() =>
          run(async () => {
            const results = await Location.geocodeAsync(address.trim());
            if (!results.length)
              throw new Error(
                "No area found. Try a fuller address or enter coordinates.",
              );
            onChange(results[0]);
          })
        }
      />
      <Notice message={message} />
      <Action
        secondary
        title={manual ? "Hide coordinates" : "Enter coordinates instead"}
        onPress={() => setManual(!manual)}
      />
      {manual && (
        <>
          <Copy>
            Useful when location permission or address search is unavailable.
          </Copy>
          <Field
            label="Latitude"
            value={lat}
            onChangeText={setLat}
            keyboardType="numbers-and-punctuation"
          />
          <Field
            label="Longitude"
            value={lng}
            onChangeText={setLng}
            keyboardType="numbers-and-punctuation"
          />
          <Action
            secondary
            title="Use these coordinates"
            onPress={() =>
              run(async () => {
                const latitude = Number(lat);
                const longitude = Number(lng);
                if (
                  !lat.trim() ||
                  !lng.trim() ||
                  !Number.isFinite(latitude) ||
                  !Number.isFinite(longitude) ||
                  Math.abs(latitude) > 90 ||
                  Math.abs(longitude) > 180
                )
                  throw new Error("Enter valid latitude and longitude.");
                onChange({ latitude, longitude });
              })
            }
          />
        </>
      )}
    </>
  );
}
