import { useQuery } from "@tanstack/react-query";
import { CheckCircle2, Loader2, XCircle } from "lucide-react";
import { qk } from "@/shared/query/keys";
import { systemService } from "@/shared/services/system";

/**
 * Phase 1: calls the Rust `ping` command so the React → Tauri IPC path is exercised on startup.
 */
export default function BackendStatus() {
  const { data, isPending, isError } = useQuery({
    queryKey: qk.system.ping,
    queryFn: () => systemService.ping(),
    retry: false,
    staleTime: Infinity,
  });

  if (isPending) {
    return (
      <span className="flex items-center gap-1 text-xs text-text-muted">
        <Loader2 className="h-3 w-3 animate-spin" />
        Connecting
      </span>
    );
  }

  if (isError || !data) {
    return (
      <span className="flex items-center gap-1 text-xs text-danger">
        <XCircle className="h-3 w-3" />
        Backend offline
      </span>
    );
  }

  return (
    <span
      className="flex items-center gap-1 text-xs text-text-muted"
      title={`${data.name} v${data.version}`}
    >
      <CheckCircle2 className="h-3 w-3 text-success" />
      Backend ready
    </span>
  );
}
