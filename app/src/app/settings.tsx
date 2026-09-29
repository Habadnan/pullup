import { useCallback, useState } from "react";
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  signOut,
} from "firebase/auth";
import { router, useFocusEffect } from "expo-router";
import {
  Action,
  Copy,
  Field,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { api, type Profile } from "@/lib/api";
import { auth } from "@/lib/firebase";
import { useSession } from "@/context/session";
export default function Settings() {
  const { user, admin } = useSession();
  const [blocks, setBlocks] = useState<Profile[]>([]);
  const [deleting, setDeleting] = useState(false);
  const [password, setPassword] = useState("");
  const [info, setInfo] = useState("");
  const { run, busy, message } = useAction();
  const load = useCallback(async () => {
    setBlocks((await api<{ users: Profile[] }>("/blocks")).users);
  }, []);
  useFocusEffect(
    useCallback(() => {
      void run(load);
    }, [load, run]),
  );
  return (
    <Screen>
      <Heading>Account & safety</Heading>
      <Copy>{user?.email}</Copy>
      <Notice message={message} />
      {info && <Copy>{info}</Copy>}
      <Action
        secondary
        disabled={busy}
        title="Send password reset email"
        onPress={() =>
          run(async () => {
            await sendPasswordResetEmail(auth(), user!.email!);
            setInfo("Password reset email sent.");
          })
        }
      />
      <Action
        secondary
        disabled={busy}
        title="Sign out"
        onPress={() =>
          run(async () => {
            await signOut(auth());
          })
        }
      />
      {admin && (
        <Action
          secondary
          title="Review reports"
          onPress={() => router.push("/reports")}
        />
      )}
      <Heading>Blocked users</Heading>
      {!blocks.length && <Copy>You haven’t blocked anyone.</Copy>}
      {blocks.map((p) => (
        <Action
          key={p.id}
          secondary
          disabled={busy}
          title={`Unblock ${p.displayName}`}
          onPress={() =>
            run(async () => {
              await api(`/blocks/${p.id}`, "DELETE");
              await load();
            })
          }
        />
      ))}
      <Heading>Delete account</Heading>
      <Copy>
        Deletes your profile, hosted hangouts, attendance, and sign-in account.
        This cannot be undone.
      </Copy>
      {!deleting ? (
        <Action
          danger
          title="Delete my account"
          onPress={() => setDeleting(true)}
        />
      ) : (
        <>
          <Field
            label="Confirm your password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="current-password"
          />
          <Action
            danger
            disabled={busy}
            title="Permanently delete my account"
            onPress={() =>
              run(async () => {
                await reauthenticateWithCredential(
                  user!,
                  EmailAuthProvider.credential(user!.email!, password),
                );
                await api("/me", "DELETE");
                await signOut(auth());
              })
            }
          />
          <Action
            secondary
            disabled={busy}
            title="Keep my account"
            onPress={() => {
              setDeleting(false);
              setPassword("");
            }}
          />
        </>
      )}
    </Screen>
  );
}
