import { createFileRoute } from "@tanstack/react-router";
import { ShiftsView } from "@/components/views/shifts";

export const Route = createFileRoute("/shifts")({
  component: ShiftsView,
});
