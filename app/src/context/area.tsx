import {
  createContext,
  useContext,
  useState,
  type PropsWithChildren,
} from "react";
export type Area = {
  latitude: number;
  longitude: number;
  label: string;
  zip?: string;
};
export type Radius = 1 | 5 | 10 | 25;
type SearchArea = {
  area: Area | null;
  miles: Radius;
  setArea: (area: Area) => void;
  setMiles: (miles: Radius) => void;
};
const Context = createContext<SearchArea | null>(null);
export function AreaProvider({ children }: PropsWithChildren) {
  const [area, setArea] = useState<Area | null>(null);
  const [miles, setMiles] = useState<Radius>(5);
  return (
    <Context.Provider value={{ area, setArea, miles, setMiles }}>
      {children}
    </Context.Provider>
  );
}
export function useArea() {
  const value = useContext(Context);
  if (!value) throw new Error("AreaProvider is missing");
  return value;
}
