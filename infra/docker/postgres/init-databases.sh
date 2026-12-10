#!/bin/bash
set -euo pipefail

DATABASES=(
  "auth_db"
  "user_vendor_db"
  "catalog_db"
  "inventory_db"
  "order_db"
  "payment_db"
  "fulfillment_db"
  "search_db"
  "analytics_db"
  "ai_db"
  "recommendation_db"
)

for db in "${DATABASES[@]}"; do
  echo "Creating isolated database and role: ${db}"
  psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
    DO \$\$
    BEGIN
      IF NOT EXISTS (SELECT FROM pg_catalog.pg_roles WHERE rolname = '${db}_user') THEN
        CREATE ROLE ${db}_user WITH LOGIN PASSWORD '${db}_pass';
      END IF;
    END
    \$\$;
    SELECT 'CREATE DATABASE ${db} OWNER ${db}_user'
    WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = '${db}')\gexec
    GRANT ALL PRIVILEGES ON DATABASE ${db} TO ${db}_user;
EOSQL

  if [[ "$db" == "search_db" || "$db" == "ai_db" || "$db" == "recommendation_db" ]]; then
    psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "${db}" <<-EOSQL
      CREATE EXTENSION IF NOT EXISTS vector;
EOSQL
  fi
done

echo "All Cartify service databases initialized."
