import { Trend, Counter, Rate } from 'k6/metrics';

// Métricas customizadas (aparecem no resumo e podem ter thresholds próprios).
export const loginDuration = new Trend('login_duration', true);
export const checkoutDuration = new Trend('checkout_duration', true);
export const ordersCreated = new Counter('orders_created');
export const orderSuccess = new Rate('order_success');
