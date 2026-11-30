export const environment = {
  production: false,
  // Mismo origen que en Docker: el proxy de Angular (proxy.conf.json) manda /api al backend en el
  // 8084, igual que nginx en el contenedor del front.
  apiBaseUrl: '/api',
};
