import { Tabs } from "expo-router";
import { colors } from "@/components/ui";
export const unstable_settings = { initialRouteName: "nearby" };
export default function Layout() {
  return (
    <Tabs
      initialRouteName="nearby"
      screenOptions={{
        tabBarActiveTintColor: colors.green,
        headerStyle: { backgroundColor: colors.paper },
        headerTintColor: colors.ink,
        headerShadowVisible: false,
        tabBarIconStyle: { display: "none" },
        tabBarLabelStyle: { fontSize: 14, fontWeight: "600" },
      }}
    >
      <Tabs.Screen name="nearby" options={{ title: "Nearby" }} />
      <Tabs.Screen name="create" options={{ title: "Create" }} />
      <Tabs.Screen name="profile" options={{ title: "My profile" }} />
    </Tabs>
  );
}
