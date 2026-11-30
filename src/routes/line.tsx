import { createFileRoute } from "@tanstack/react-router";
import { LineView } from "@/components/views/line";

export const Route = createFileRoute("/line")({
  component: LineView,
});
