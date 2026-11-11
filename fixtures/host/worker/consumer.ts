export interface Bus { subscribe(topic: string, handler: (orderId: string) => Promise<void>): void }
export interface Mailer { send(orderId: string): Promise<void> }
export function registerNotifications(bus: Bus, mailer: Mailer): void {
  bus.subscribe('orders.created', async orderId => {
    await mailer.send(orderId);
  });
}
