import { AreaProvider } from "@/context/area";
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { SessionProvider, useSession } from "@/context/session";
import { colors, Copy, Heading, Loading, Screen } from "@/components/ui";
import { configured } from "@/lib/firebase";

function Routes() {
  const { user, profile, loading, error } = useSession();
  if (!configured)
    return (
      <Screen>
        <Heading>PullUp</Heading>
        <Copy>
          This build is not connected yet. Configure the Firebase and API
          environment values, then restart the app.
        </Copy>
      </Screen>
    );
  if (loading)
    return (
      <Screen>
        <Loading />
      </Screen>
    );
  const ready = Boolean(user?.emailVerified && profile && !error);
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: colors.paper },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
      }}
    >
      <Stack.Protected guard={!ready}>
        <Stack.Screen name="index" options={{ title: "PullUp" }} />
      </Stack.Protected>
      <Stack.Protected guard={ready}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="hangout/[id]" options={{ title: "Hangout" }} />
        <Stack.Screen name="user/[id]" options={{ title: "Profile" }} />
        <Stack.Screen name="settings" options={{ title: "Account & safety" }} />
        <Stack.Screen name="reports" options={{ title: "Report review" }} />
      </Stack.Protected>
    </Stack>
  );
}
export default function Layout() {
  return (
    <SessionProvider>
      <StatusBar style="dark" />
      <AreaProvider>
        <Routes />
      </AreaProvider>
    </SessionProvider>
  );
}
