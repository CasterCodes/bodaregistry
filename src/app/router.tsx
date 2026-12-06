import { lazy } from "react";
import { createBrowserRouter, Navigate } from "react-router";
import AppLayout from "@/_components/layout/AppLayout";
import ProtectedRoute from "@/_components/ProtectedRoute";
import ChangePasswordPage from "@/features/auth/ChangePasswordPage";
import LoginPage from "@/features/auth/LoginPage";
// Setup & shell
import SplashScreen from "@/features/auth/SplashScreen";
import SetupWizard from "@/features/setup/SetupWizard";

// Main features
const Dashboard = lazy(() => import("@/features/dashboard/Dashboard"));
const RidersList = lazy(() => import("@/features/riders/RidersList"));
const RiderDetails = lazy(() => import("@/features/riders/RiderDetails"));
const Stages = lazy(() => import("@/features/stages/Stages"));
const Motorcycles = lazy(() => import("@/features/motorcycles/Motorcycles"));
const Welfare = lazy(() => import("@/features/welfare/Welfare"));
const Fines = lazy(() => import("@/features/fines/Fines"));
const Officials = lazy(() => import("@/features/officials/Officials"));
const Reports = lazy(() => import("@/features/reports/Reports"));
const Connections = lazy(() => import("@/features/connections/Connections"));
const Users = lazy(() => import("@/features/users/Users"));
const BackupRestore = lazy(() => import("@/features/backup/BackupRestore"));
const Storage = lazy(() => import("@/features/storage/Storage"));
const VaultPage = lazy(() => import("@/features/vault/VaultPage"));
const Settings = lazy(() => import("@/features/settings/Settings"));

export const router = createBrowserRouter([
  {
    path: "/",
    element: <SplashScreen />,
  },
  {
    path: "/setup",
    element: <SetupWizard />,
  },
  {
    path: "/vault",
    element: <VaultPage />,
  },
  {
    path: "/login",
    element: <LoginPage />,
  },
  {
    path: "/change-password",
    element: <ChangePasswordPage />,
  },
  {
    element: <ProtectedRoute />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { path: "/dashboard", element: <Dashboard /> },
          { path: "/riders", element: <RidersList /> },
          { path: "/riders/:id", element: <RiderDetails /> },
          { path: "/stages", element: <Stages /> },
          { path: "/motorcycles", element: <Motorcycles /> },
          { path: "/welfare", element: <Welfare /> },
          { path: "/fines", element: <Fines /> },
          { path: "/officials", element: <Officials /> },
          { path: "/reports", element: <Reports /> },
          { path: "/connections", element: <Connections /> },
          { path: "/users", element: <Users /> },
          { path: "/backup", element: <BackupRestore /> },
          { path: "/storage", element: <Storage /> },
          { path: "/settings", element: <Settings /> },
        ],
      },
    ],
  },
  {
    path: "*",
    element: <Navigate to="/dashboard" replace />,
  },
]);
