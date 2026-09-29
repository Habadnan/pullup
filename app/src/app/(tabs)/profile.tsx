import { useCallback, useState } from "react";
import { router, useFocusEffect } from "expo-router";
import {
  Action,
  Copy,
  Field,
  HangoutCard,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { api, type Hangout } from "@/lib/api";
import { useSession } from "@/context/session";
export default function MyProfile() {
  const { profile, refresh } = useSession();
  const [name, setName] = useState(profile?.displayName ?? "");
  const [bio, setBio] = useState(profile?.bio ?? "");
  const [items, setItems] = useState<Hangout[]>([]);
  const [loaded, setLoaded] = useState(false);
  const { run, busy, message, setMessage } = useAction();
  const profileId = profile?.id;
  useFocusEffect(
    useCallback(() => {
      setLoaded(false);
      void run(async () => {
        const result = await api<{ hangouts: Hangout[] }>(
          `/users/${profileId}`,
        );
        setItems(result.hangouts);
        setLoaded(true);
      });
    }, [profileId, run]),
  );
  return (
    <Screen>
      <Heading>Your corner.</Heading>
      <Field
        label="Display name"
        value={name}
        onChangeText={setName}
        maxLength={60}
      />
      <Field
        label="Short bio"
        value={bio}
        onChangeText={setBio}
        multiline
        maxLength={240}
      />
      <Notice message={message} />
      <Action
        disabled={busy}
        title="Save profile"
        onPress={() =>
          run(async () => {
            await api("/me", "PUT", { displayName: name, bio });
            await refresh();
            setMessage("Profile saved.");
          })
        }
      />
      <Action
        secondary
        title="Account & safety"
        onPress={() => router.push("/settings")}
      />
      <Heading>Your upcoming plans</Heading>
      <Copy>Hangouts you host or have joined.</Copy>
      {loaded && !items.length && <Copy>No upcoming plans yet.</Copy>}
      {items.map((item) => (
        <HangoutCard key={item.id} item={item} />
      ))}
    </Screen>
  );
}
