import { useState } from "react";
import { Linking, Pressable, Text, View } from "react-native";
import * as Location from "expo-location";
import { Action, Copy, Field, Notice, colors, useAction } from "./ui";
import { api } from "@/lib/api";
import { useArea, type Area, type Radius } from "@/context/area";
export function AreaPicker({ onChange }: { onChange?: () => void }) {
  const { area, setArea } = useArea();
  const [zip, setZip] = useState(area?.zip ?? "");
  const { run, busy, message } = useAction();
  const choose = (value: Area) => {
    setArea(value);
    onChange?.();
  };
  return (
    <>
      <Field
        label="US ZIP code"
        value={zip}
        onChangeText={(value) => setZip(value.replace(/\D/g, "").slice(0, 5))}
        maxLength={5}
        keyboardType="number-pad"
        autoComplete="postal-code"
        placeholder="e.g. 10001"
      />
      <Action
        disabled={busy || zip.length !== 5}
        title={busy ? "Finding your area…" : "Use ZIP code"}
        onPress={() =>
          run(async () => {
            choose(await api<Area>(`/locations/zip/${zip}`));
          })
        }
      />
      <Copy>
        ZIP codes give an approximate starting point. Distances are measured to
        hangouts, not to other users’ homes.
      </Copy>
      <Action
        secondary
        disabled={busy}
        title="Use my current location instead"
        onPress={() =>
          run(async () => {
            if (
              (await Location.requestForegroundPermissionsAsync()).status !==
              "granted"
            )
              throw new Error(
                "Location access is off. Enter your ZIP code above instead.",
              );
            const { coords } = await Location.getCurrentPositionAsync({
              accuracy: Location.Accuracy.Balanced,
            });
            choose({
              latitude: coords.latitude,
              longitude: coords.longitude,
              label: "Your current location",
            });
          })
        }
      />
      <Notice message={message} />
      <Text
        accessibilityRole="link"
        onPress={() => void Linking.openURL("https://www.zippopotam.us/")}
        style={{ color: colors.muted, fontSize: 12 }}
      >
        ZIP data: Zippopotam.us / GeoNames
      </Text>
    </>
  );
}
export function RadiusPicker({ disabled = false }: { disabled?: boolean }) {
  const { miles, setMiles } = useArea();
  return (
    <>
      <Copy>Distance</Copy>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
        {([1, 5, 10, 25] as Radius[]).map((value) => (
          <Pressable
            key={value}
            accessibilityRole="radio"
            accessibilityLabel={`${value} ${value === 1 ? "mile" : "miles"}`}
            accessibilityState={{ checked: miles === value, disabled }}
            disabled={disabled}
            onPress={() => setMiles(value)}
            style={{
              paddingHorizontal: 18,
              paddingVertical: 14,
              borderRadius: 24,
              backgroundColor: miles === value ? colors.green : "#E4EBE3",
              opacity: disabled ? 0.5 : 1,
            }}
          >
            <Text
              style={{
                color: miles === value ? "white" : colors.ink,
                fontWeight: "600",
              }}
            >
              {value} mi
            </Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}
