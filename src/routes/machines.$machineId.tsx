import { createFileRoute } from "@tanstack/react-router";
import { MachineView } from "@/components/views/machine";

export const Route = createFileRoute("/machines/$machineId")({
  component: MachineRoute,
});

function MachineRoute() {
  const { machineId } = Route.useParams();
  return <MachineView machineId={machineId} />;
}
