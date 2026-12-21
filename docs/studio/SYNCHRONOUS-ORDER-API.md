# Synchronous order lookup

Branch `fix/synchronous-order-api`

1. Keep the historical approved models intact. Add a synthetic website draft for GET /orders/{id} with one Order API and one PostgreSQL resource.
2. Combine the two local stages into 5 ms. Hold the API slot during the 5 ms database call. Sample every 108 ms. A 100 ms interval aligns with every eighth arrival and misses the database work. At 108 ms the first snapshot catches the API waiting on PostgreSQL.
3. Verify the synchronous path and results. Update the README, homepage, sample HTML, JSON and screenshot. Check the owner-only demo.
