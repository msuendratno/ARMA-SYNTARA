import { createFileRoute } from "@tanstack/react-router";
import { OeeView } from "@/components/views/oee";

export const Route = createFileRoute("/oee")({
  component: OeeView,
});
