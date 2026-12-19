# `been-there` Production Deployment Runbook (Hetzner US-East ~$4.50/mo)

## 1. Architecture
- **VPS:** 1 Hetzner Cloud CAX11 / CX22 (US-East Ashburn)
- **Reverse Proxy:** `caddy:2-alpine` (automatic Let's Encrypt HTTPS, HTTP/2 & HTTP/3)
- **API:** Go modular monolith binary + embedded async workers (`api:8080`, internal only)
- **Data:** `postgis/postgis:17-3.5-alpine` + `redis:7-alpine` (internal Docker network only)
- **Object Storage & Backups:** Cloudflare R2 (10GB free, $0 egress)

## 2. Firewall & Security
```bash
sudo ufw default deny incoming
sudo ufw default allow outgoing
sudo ufw allow 22/tcp   # SSH key-only
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw allow 443/udp
sudo ufw enable
```

## 3. Environment Setup (Zero Secrets in Git)
```bash
cp .env.example /opt/been-there/.env
chmod 600 /opt/been-there/.env
# Fill production secrets:
# - API_DOMAIN, DATABASE_URL, REDIS_URL, POSTGRES_PASSWORD
# - CLERK_PEM_PUBLIC_KEY (RS256 required in production)
# - S3_ENDPOINT, S3_PUBLIC_URL, S3_ACCESS_KEY, S3_SECRET_KEY (Cloudflare R2)
# - GOOGLE_PLACES_API_KEY, GEMINI_API_KEY
```

## 4. Deploy & Verify
```bash
cd /opt/been-there
docker compose -f deploy/docker-compose.prod.yml --env-file .env up -d --build
curl -fsS https://api.<domain>/v1/health | jq .
```
Expected response: `status: "ok"` with `postgres: "ok"` and `redis: "ok"`.

## 5. Automated Daily Backups to Cloudflare R2
Add to root crontab (`crontab -e`):
```cron
0 4 * * * set -a; source /opt/been-there/.env; set +a; /opt/been-there/deploy/backup-postgres-r2.sh >> /var/log/beenthere-backup.log 2>&1
```
**Retention:** Set a 14-day lifecycle rule on the private R2 backup bucket. Test restore quarterly into a staging container:
```bash
pg_restore -U beenthere -d beenthere_restore --clean --if-exists beenthere-YYYYMMDDTHHMMSSZ.dump
```
