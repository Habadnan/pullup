import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import {
  Action,
  Card,
  Copy,
  Field,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { api } from "@/lib/api";
import { useSession } from "@/context/session";
type Report = {
  id: string;
  reason: string;
  reporter_id: string;
  reported_user_id: string | null;
  hangout_id: string | null;
  created_at: string;
};
export default function Reports() {
  const { admin } = useSession();
  const [reports, setReports] = useState<Report[]>([]);
  const [note, setNote] = useState("");
  const { run, busy, message } = useAction();
  const load = useCallback(async () => {
    if (admin)
      setReports((await api<{ reports: Report[] }>("/admin/reports")).reports);
  }, [admin]);
  useFocusEffect(
    useCallback(() => {
      void run(load);
    }, [load, run]),
  );
  if (!admin)
    return (
      <Screen>
        <Copy>Administrator access required.</Copy>
      </Screen>
    );
  const resolve = (id: string, action: string) =>
    run(async () => {
      await api(`/admin/reports/${id}/resolve`, "POST", { action, note });
      setNote("");
      await load();
    });
  return (
    <Screen>
      <Heading>Open reports</Heading>
      <Notice message={message} />
      <Action
        secondary
        disabled={busy}
        title="Refresh"
        onPress={() => run(load)}
      />
      <Copy>
        Review the report before resolving it. User suspensions are managed in
        Firebase Authentication.
      </Copy>
      <Field
        label="Resolution note"
        value={note}
        onChangeText={setNote}
        multiline
        maxLength={1000}
      />
      {!reports.length && <Copy>No open reports.</Copy>}
      {reports.map((r) => (
        <Card key={r.id}>
          <Copy>{r.reason}</Copy>
          <Copy>Reported {new Date(r.created_at).toLocaleString()}</Copy>
          <Copy>
            Target: {r.hangout_id ?? r.reported_user_id ?? "Deleted content"}
          </Copy>
          <Action
            secondary
            disabled={busy}
            title="Dismiss / mark reviewed"
            onPress={() => resolve(r.id, "dismiss")}
          />
          {r.hangout_id && (
            <Action
              danger
              disabled={busy}
              title="Hide hangout and resolve"
              onPress={() => resolve(r.id, "hide-hangout")}
            />
          )}
        </Card>
      ))}
    </Screen>
  );
}
