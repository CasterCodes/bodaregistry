import { Navigate, Outlet } from "react-router";
import { useAppStore } from "@/shared/state/appStore";

export default function ProtectedRoute() {
  const setupComplete = useAppStore((s) => s.setupComplete);
  const session = useAppStore((s) => s.session);

  if (!setupComplete) {
    return <Navigate to="/setup" replace />;
  }

  if (!session) {
    return <Navigate to="/login" replace />;
  }

  if (session.mustChangePassword) {
    return <Navigate to="/change-password" replace />;
  }

  return <Outlet />;
}
