import { createFileRoute } from "@tanstack/react-router";
import { AlarmsView } from "@/components/views/alarms";

export const Route = createFileRoute("/alarms")({
  component: AlarmsView,
});
