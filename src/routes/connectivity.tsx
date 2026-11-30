import { createFileRoute } from "@tanstack/react-router";
import { ConnectivityView } from "@/components/views/connectivity";

export const Route = createFileRoute("/connectivity")({
  component: ConnectivityView,
});
