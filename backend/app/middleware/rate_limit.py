from fastapi import Request, Response
from starlette.middleware.base import BaseHTTPMiddleware
from starlette.responses import JSONResponse
from collections import defaultdict
import time

from app.config.settings import settings


class RateLimitMiddleware(BaseHTTPMiddleware):
    """
    Simple in-process token bucket rate limiter.
    For production, swap with Redis-backed limiter (e.g. slowapi).
    """
    def __init__(self, app):
        super().__init__(app)
        self._buckets: dict[str, list[float]] = defaultdict(list)

    async def dispatch(self, request: Request, call_next):
        # Skip health checks and CORS preflights
        if request.method == "OPTIONS" or request.url.path in ("/", "/health"):
            return await call_next(request)

        ip = "unknown"
        if settings.TRUST_PROXY_HEADERS:
            # Check Cloudflare connecting IP
            cf_ip = request.headers.get("CF-Connecting-IP")
            if cf_ip:
                ip = cf_ip.strip()
            else:
                # Check standard X-Forwarded-For (leftmost is the original client)
                xff = request.headers.get("X-Forwarded-For")
                if xff:
                    ip = xff.split(",")[0].strip()

        if ip == "unknown" and request.client:
            ip = request.client.host

        now = time.time()
        window = settings.RATE_LIMIT_WINDOW

        # Remove timestamps outside the window
        self._buckets[ip] = [t for t in self._buckets[ip] if now - t < window]
        if not self._buckets[ip]:
            del self._buckets[ip]

        # Prevent unbounded dictionary growth if many unique IPs hit the server
        if len(self._buckets) > 5000:
            stale_ips = [k for k, timestamps in self._buckets.items() if not timestamps or now - timestamps[-1] >= window]
            for k in stale_ips:
                self._buckets.pop(k, None)

        if len(self._buckets.get(ip, [])) >= settings.RATE_LIMIT_REQUESTS:
            return JSONResponse(
                status_code=429,
                content={"detail": "Too many requests. Please slow down."},
                headers={
                    "Retry-After": str(window),
                    "X-RateLimit-Limit": str(settings.RATE_LIMIT_REQUESTS),
                    "X-RateLimit-Remaining": "0",
                },
            )

        self._buckets[ip].append(now)
        response = await call_next(request)
        remaining = settings.RATE_LIMIT_REQUESTS - len(self._buckets[ip])
        response.headers["X-RateLimit-Limit"] = str(settings.RATE_LIMIT_REQUESTS)
        response.headers["X-RateLimit-Remaining"] = str(max(remaining, 0))
        return response
