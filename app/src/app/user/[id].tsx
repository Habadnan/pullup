import { useCallback, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  Action,
  Copy,
  HangoutCard,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { Report } from "@/components/report";
import { api, type Hangout, type Profile } from "@/lib/api";
import { useSession } from "@/context/session";
export default function UserProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const [person, setPerson] = useState<
    (Profile & { hangouts: Hangout[] }) | null
  >(null);
  const [confirm, setConfirm] = useState(false);
  const { run, busy, message } = useAction();
  const load = useCallback(async () => {
    setPerson(null);
    setPerson(await api<Profile & { hangouts: Hangout[] }>(`/users/${id}`));
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void run(load);
    }, [load, run]),
  );
  return (
    <Screen>
      <Notice message={message} />
      {person ? (
        <>
          <Heading>{person.displayName}</Heading>
          <Copy>{person.bio || "No bio yet."}</Copy>
          <Heading>
            {id === user?.uid ? "Upcoming plans" : "Hosting soon"}
          </Heading>
          {!person.hangouts.length && <Copy>No upcoming hangouts.</Copy>}
          {person.hangouts.map((item) => (
            <HangoutCard key={item.id} item={item} />
          ))}
          {id !== user?.uid && (
            <>
              <Report userId={id} />
              <Copy>
                Blocking hides your profiles and hosted hangouts from each other
                and removes attendance at each other’s hangouts.
              </Copy>
              <Action
                danger
                disabled={busy}
                title={confirm ? "Confirm block" : "Block user"}
                onPress={() => {
                  if (!confirm) {
                    setConfirm(true);
                    return;
                  }
                  void run(async () => {
                    await api(`/blocks/${id}`, "POST");
                    router.replace("/(tabs)/nearby");
                  });
                }}
              />
            </>
          )}
        </>
      ) : (
        <Action
          secondary
          disabled={busy}
          title={busy ? "Loading…" : "Retry profile"}
          onPress={() => run(load)}
        />
      )}
    </Screen>
  );
}
