import { onAuthStateChanged, type User } from "firebase/auth";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type PropsWithChildren,
} from "react";
import { api, type Profile } from "@/lib/api";
import { auth, configured } from "@/lib/firebase";

type Session = {
  user: User | null;
  profile: Profile | null;
  admin: boolean;
  loading: boolean;
  error: string;
  refresh: () => Promise<void>;
};
const Context = createContext<Session>({
  user: null,
  profile: null,
  admin: false,
  loading: true,
  error: "",
  refresh: async () => {},
});
export function SessionProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [admin, setAdmin] = useState(false);
  const [loading, setLoading] = useState(configured);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    const current = configured ? auth().currentUser : null;
    setError("");
    if (current) {
      await current.reload();
      await current.getIdToken(true);
    }
    setUser(current);
    if (current?.emailVerified) {
      const result = await api<{ profile: Profile | null; admin: boolean }>(
        "/me",
      );
      setProfile(result.profile);
      setAdmin(result.admin);
    } else {
      setProfile(null);
      setAdmin(false);
    }
  }, []);
  useEffect(() => {
    if (!configured) return;
    return onAuthStateChanged(auth(), () => {
      setLoading(true);
      refresh()
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    });
  }, [refresh]);
  return (
    <Context.Provider value={{ user, profile, admin, loading, error, refresh }}>
      {children}
    </Context.Provider>
  );
}
export const useSession = () => useContext(Context);
