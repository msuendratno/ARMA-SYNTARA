import { createFileRoute } from "@tanstack/react-router";
import { ReportsView } from "@/components/views/reports";

export const Route = createFileRoute("/reports")({
  component: ReportsView,
});
