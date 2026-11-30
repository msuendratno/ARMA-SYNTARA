import { createFileRoute } from "@tanstack/react-router";
import { OverviewView } from "@/components/views/overview";

export const Route = createFileRoute("/")({
  component: OverviewView,
});
