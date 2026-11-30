import { createFileRoute } from "@tanstack/react-router";
import { QualityView } from "@/components/views/quality";

export const Route = createFileRoute("/quality")({
  component: QualityView,
});
