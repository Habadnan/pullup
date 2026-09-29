import { useState } from "react";
import { api } from "@/lib/api";
import { Action, Copy, Field, Notice, useAction } from "./ui";
export function Report({
  userId,
  hangoutId,
}: {
  userId?: string;
  hangoutId?: string;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  const { run, busy, message } = useAction();
  if (sent)
    return <Copy>Report received. The PullUp operator can review it.</Copy>;
  return (
    <>
      <Action
        secondary
        title={open ? "Close report" : "Report a concern"}
        onPress={() => setOpen(!open)}
      />
      {open && (
        <>
          <Field
            label="What happened?"
            value={reason}
            onChangeText={setReason}
            multiline
            maxLength={1000}
          />
          <Notice message={message} />
          <Action
            disabled={busy}
            title="Submit report"
            onPress={() =>
              run(async () => {
                await api("/reports", "POST", { userId, hangoutId, reason });
                setSent(true);
              })
            }
          />
        </>
      )}
    </>
  );
}
