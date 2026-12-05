import { RouterProvider } from "react-router";
import { router } from "./router";
import { Providers } from "./providers";
import { useDatabase } from "@/hooks/useDatabase";
import "../App.css";

function App() {
  // Load seed data into the Zustand stores on startup.
  useDatabase();

  return (
    <Providers>
      <RouterProvider router={router} />
    </Providers>
  );
}

export default App;
