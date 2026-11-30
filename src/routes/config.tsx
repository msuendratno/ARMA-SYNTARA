import { createFileRoute } from "@tanstack/react-router";
import { ConfigView } from "@/components/views/config";

export const Route = createFileRoute("/config")({
  component: ConfigView,
});
