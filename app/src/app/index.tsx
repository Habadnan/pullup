import { useState } from "react";
import {
  createUserWithEmailAndPassword,
  deleteUser,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  Action,
  Copy,
  Field,
  Heading,
  Notice,
  Screen,
  useAction,
} from "@/components/ui";
import { auth } from "@/lib/firebase";
import { api } from "@/lib/api";
import { useSession } from "@/context/session";

export default function Welcome() {
  const { user, error, refresh } = useSession();
  const [signup, setSignup] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [info, setInfo] = useState("");
  const { run, busy, message } = useAction();
  return (
    <Screen>
      <Heading>
        {user
          ? user.emailVerified
            ? "Make it yours."
            : "Check your inbox."
          : "Good plans start here."}
      </Heading>
      <Copy>
        {user
          ? user.emailVerified
            ? "Add a name people will recognize and a little about yourself."
            : `Verify ${user.email} before joining the community.`
          : "Find something to do nearby. Meet up in real life."}
      </Copy>
      <Notice message={message || error} />
      {info && !user?.emailVerified ? <Copy>{info}</Copy> : null}
      {!user ? (
        <>
          <Field
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            keyboardType="email-address"
            autoComplete="email"
          />
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete={signup ? "new-password" : "current-password"}
          />
          {signup && <Copy>Use at least 8 characters.</Copy>}
          <Action
            disabled={busy}
            title={
              busy ? "Please wait…" : signup ? "Create account" : "Sign in"
            }
            onPress={() =>
              run(async () => {
                setInfo("");
                if (signup) {
                  if (password.length < 8)
                    throw new Error("Use at least 8 characters.");
                  const result = await createUserWithEmailAndPassword(
                    auth(),
                    email.trim(),
                    password,
                  );
                  await sendEmailVerification(result.user);
                } else
                  await signInWithEmailAndPassword(
                    auth(),
                    email.trim(),
                    password,
                  );
              })
            }
          />
          <Action
            secondary
            disabled={busy}
            title={
              signup
                ? "Already have an account? Sign in"
                : "New here? Create an account"
            }
            onPress={() => setSignup(!signup)}
          />
          <Action
            secondary
            disabled={busy}
            title="Forgot password?"
            onPress={() =>
              run(async () => {
                await sendPasswordResetEmail(auth(), email.trim());
                setInfo(
                  "If an account uses that email, you’ll receive reset instructions.",
                );
              })
            }
          />
        </>
      ) : !user.emailVerified ? (
        <>
          <Action
            disabled={busy}
            title="I’ve verified my email"
            onPress={() =>
              run(async () => {
                await refresh();
                if (!auth().currentUser?.emailVerified)
                  setInfo(
                    "Your email is not verified yet. Open the link in your inbox first.",
                  );
              })
            }
          />
          <Action
            secondary
            disabled={busy}
            title="Resend verification email"
            onPress={() =>
              run(async () => {
                await sendEmailVerification(user);
                setInfo("Verification email sent. Check your spam folder too.");
              })
            }
          />
          <Action
            secondary
            disabled={busy}
            title="Delete this unverified account"
            onPress={() =>
              run(async () => {
                await deleteUser(user);
              })
            }
          />
        </>
      ) : (
        <>
          <Field
            label="Display name"
            maxLength={60}
            value={name}
            onChangeText={setName}
          />
          <Field
            label="Short bio (optional)"
            maxLength={240}
            multiline
            value={bio}
            onChangeText={setBio}
          />
          <Action
            disabled={busy}
            title="Save profile"
            onPress={() =>
              run(async () => {
                await api("/me", "PUT", { displayName: name, bio });
                await refresh();
              })
            }
          />
          {error && (
            <Action
              secondary
              disabled={busy}
              title="Retry connection"
              onPress={() => run(refresh)}
            />
          )}
        </>
      )}
      {user && (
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
      )}
    </Screen>
  );
}
