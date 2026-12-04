import { useEffect, useState } from "react";
import { useServer, useSharedCase } from "./shared.js";
import Tenant from "./components/Tenant.jsx";
import Landlord from "./components/Landlord.jsx";
import CodeGate from "./components/CodeGate.jsx";

// "#/landlord" shows Henk's screen; anything else shows the tenant's phone with the test controls.
export default function App() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const f = () => setHash(window.location.hash);
    window.addEventListener("hashchange", f);
    return () => window.removeEventListener("hashchange", f);
  }, []);
  const server = useServer();
  const shared = useSharedCase(server.online && server.shared && server.codeOk);
  if (server.checked && server.needsCode && !server.codeOk) return <CodeGate onDone={server.recheck} />;
  if (hash.startsWith("#/landlord")) return <Landlord shared={shared} server={server} />;
  return <Tenant shared={shared} server={server} />;
}
