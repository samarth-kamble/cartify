import http from 'k6/http';
import { Counter } from 'k6/metrics';

export const options = {
  scenarios: {
    flash_sale_spike: {
      executor: 'shared-iterations',
      vus: 20,
      iterations: 20,
      maxDuration: '30s',
    },
  },
};

const successfulReservations = new Counter('successful_reservations');
const outOfStockRejections = new Counter('out_of_stock_rejections');

const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal:3000';
const TOKEN = __ENV.TOKEN;
const PRODUCT_ID = __ENV.PRODUCT_ID;
const ENDPOINT = __ENV.ENDPOINT || '/inventory/reserve-naive';

export default function () {
  const res = http.post(
    `${BASE_URL}${ENDPOINT}`,
    JSON.stringify({ productId: PRODUCT_ID, quantity: 1 }),
    {
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${TOKEN}`,
      },
    },
  );

  if (res.status === 200 || res.status === 201) {
    successfulReservations.add(1);
  } else if (res.status === 409) {
    outOfStockRejections.add(1);
  }
}
