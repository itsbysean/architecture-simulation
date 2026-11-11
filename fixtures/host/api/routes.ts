export interface Broker { publish(topic: string, orderId: string): Promise<void> }
export async function createOrder(broker: Broker, orderId: string): Promise<{ status: number }> {
  await broker.publish('orders.created', orderId);
  return { status: 202 };
}
