import { useMemo } from "react";
import { createStore, resolveFirebaseConfig } from "./store";
import { Board } from "./components/Board";
import { FirebaseGate } from "./auth/FirebaseGate";

export default function App() {
  const config = useMemo(() => resolveFirebaseConfig(), []);
  if (!config) return <LocalApp />;
  return <FirebaseGate config={config} />;
}

function LocalApp() {
  const { store } = useMemo(() => createStore(), []);
  return <Board store={store} badge="This browser" />;
}
