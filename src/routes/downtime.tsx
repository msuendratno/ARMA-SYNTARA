import { createFileRoute } from "@tanstack/react-router";
import { DowntimeView } from "@/components/views/downtime";

export const Route = createFileRoute("/downtime")({
  component: DowntimeView,
});
