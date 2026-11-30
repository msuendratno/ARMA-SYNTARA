import { createFileRoute } from "@tanstack/react-router";
import { OrdersView } from "@/components/views/orders";

export const Route = createFileRoute("/orders")({
  component: OrdersView,
});
