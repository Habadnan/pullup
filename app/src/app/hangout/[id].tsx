import { useCallback, useEffect, useState } from "react";
import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import {
  Action,
  Card,
  Copy,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { Report } from "@/components/report";
import { api, type Detail } from "@/lib/api";
import { useSession } from "@/context/session";
export default function Hangout() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useSession();
  const [item, setItem] = useState<Detail | null>(null);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const { run, busy, message } = useAction();
  const load = useCallback(async () => {
    setItem(null);
    setItem(await api<Detail>(`/hangouts/${id}`));
  }, [id]);
  useFocusEffect(
    useCallback(() => {
      void run(load);
    }, [load, run]),
  );
  const host = item?.hostId === user?.uid;
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(timer);
  }, []);
  const ended = item ? new Date(item.endsAt).getTime() <= now : false;
  return (
    <Screen>
      <Notice message={message} />
      {!item ? (
        <>
          <Copy>
            {busy ? "Loading hangout…" : "Unable to load this hangout."}
          </Copy>
          <Action
            secondary
            disabled={busy}
            title="Retry"
            onPress={() => run(load)}
          />
        </>
      ) : (
        <>
          <Heading>{item.title}</Heading>
          <Copy>{item.description}</Copy>
          <Card>
            <Copy>{item.placeName}</Copy>
            <Copy>
              {new Date(item.startsAt).toLocaleString()} –{" "}
              {new Date(item.endsAt).toLocaleString()}
            </Copy>
            <Copy>
              {item.attendeeCount} joining
              {item.maxSpots === null
                ? ""
                : ` · ${Math.max(0, item.maxSpots - item.attendeeCount)} guest spots left`}
            </Copy>
            <Copy>
              Location: {item.latitude.toFixed(5)}, {item.longitude.toFixed(5)}
            </Copy>
          </Card>
          <Action
            secondary
            title={`Hosted by ${item.hostName}`}
            onPress={() =>
              router.push({
                pathname: "/user/[id]",
                params: { id: item.hostId },
              })
            }
          />
          {item.cancelledAt ? (
            <Copy>This hangout was cancelled.</Copy>
          ) : ended ? (
            <Copy>This hangout has ended.</Copy>
          ) : host ? (
            <>
              <Copy>You’re hosting.</Copy>
              <Action
                danger
                disabled={busy}
                title={
                  confirmCancel ? "Confirm cancellation" : "Cancel hangout"
                }
                onPress={() => {
                  if (!confirmCancel) {
                    setConfirmCancel(true);
                    return;
                  }
                  void run(async () => {
                    await api(`/hangouts/${id}/cancel`, "POST");
                    await load();
                  });
                }}
              />
              {confirmCancel && (
                <Action
                  secondary
                  title="Keep hangout"
                  onPress={() => setConfirmCancel(false)}
                />
              )}
            </>
          ) : item.removed ? (
            <Copy>The host removed you from this hangout.</Copy>
          ) : (
            <Action
              disabled={
                busy ||
                (!item.joined &&
                  item.maxSpots !== null &&
                  item.attendeeCount >= item.maxSpots)
              }
              title={
                item.joined
                  ? "Leave hangout"
                  : item.maxSpots !== null &&
                      item.attendeeCount >= item.maxSpots
                    ? "Hangout full"
                    : "I’m pulling up"
              }
              onPress={() =>
                run(async () => {
                  await api(
                    `/hangouts/${id}/join`,
                    item.joined ? "DELETE" : "POST",
                  );
                  await load();
                })
              }
            />
          )}
          <Heading>Who’s coming</Heading>
          {!item.attendees.length && <Copy>No guests yet.</Copy>}
          {item.attendees.map((person) => (
            <Card key={person.id}>
              <Action
                secondary
                title={person.displayName}
                onPress={() =>
                  router.push({
                    pathname: "/user/[id]",
                    params: { id: person.id },
                  })
                }
              />
              {host && !ended && !item.cancelledAt && (
                <Action
                  secondary
                  disabled={busy}
                  title={`Remove ${person.displayName}`}
                  onPress={() =>
                    run(async () => {
                      await api(
                        `/hangouts/${id}/attendees/${person.id}`,
                        "DELETE",
                      );
                      await load();
                    })
                  }
                />
              )}
            </Card>
          ))}
          {!host && <Report hangoutId={id} />}
        </>
      )}
    </Screen>
  );
}
