import os
import time
import datetime
import logging
from collections import defaultdict
from typing import Optional

from fastapi import Request, HTTPException, Depends
from sqlalchemy.orm import Session

from database import get_db, RateLimitLog, User
from auth import get_current_user_optional

logger = logging.getLogger("quizverse.rate_limiter")

class InMemoryRateLimiter:
    def __init__(self):
        # Maps key -> list of request timestamps
        self.requests = defaultdict(list)

    def check_limit(self, key: str, max_requests: int, period_seconds: int):
        now = time.time()
        window_start = now - period_seconds
        
        # Keep only timestamps within the window
        self.requests[key] = [t for t in self.requests[key] if t > window_start]
        
        if len(self.requests[key]) >= max_requests:
            first_request_time = self.requests[key][0]
            retry_after = int(period_seconds - (now - first_request_time))
            raise HTTPException(
                status_code=429,
                detail="Too many requests. Please try again later.",
                headers={"Retry-After": str(max(1, retry_after))}
            )
        
        self.requests[key].append(now)

global_limiter = InMemoryRateLimiter()

async def rate_limiter_dependency(
    request: Request,
    current_user: Optional[User] = Depends(get_current_user_optional)
):
    path = request.url.path
    # Exclude static files and health checks from rate limiting
    if path.startswith("/static") or path == "/favicon.ico":
        return

    # Check if user is authenticated
    if current_user:
        # Looser limits for authenticated users
        limit_period = int(os.environ.get("AUTH_USER_LIMIT_PERIOD_SECONDS", 60))
        limit_max = int(os.environ.get("AUTH_USER_LIMIT_MAX_REQUESTS", 100))
        key = f"user_{current_user.id}"
        global_limiter.check_limit(key, limit_max, limit_period)
    else:
        # Moderate limits for public endpoints
        limit_period = int(os.environ.get("PUBLIC_LIMIT_PERIOD_SECONDS", 60))
        limit_max = int(os.environ.get("PUBLIC_LIMIT_MAX_REQUESTS", 30))
        key = f"ip_{request.client.host}"
        global_limiter.check_limit(key, limit_max, limit_period)

def check_auth_rate_limit(ip: str, identifier: str, db: Session):
    """
    Checks the rate limit for login/signup routes.
    Employs per-IP and per-account failed attempt tracking with exponential backoff.
    """
    max_attempts = int(os.environ.get("AUTH_MAX_ATTEMPTS", 3))
    base_delay = float(os.environ.get("AUTH_BASE_DELAY_SECONDS", 10))
    backoff_factor = float(os.environ.get("AUTH_BACKOFF_FACTOR", 2.0))
    max_delay = float(os.environ.get("AUTH_MAX_DELAY_SECONDS", 3600))
    reset_window = int(os.environ.get("AUTH_RESET_WINDOW_MINUTES", 15))

    now = datetime.datetime.utcnow()
    window_start = now - datetime.timedelta(minutes=reset_window)

    # 1. Determine last success timestamp to only evaluate failures after the last successful login/signup.
    last_success = db.query(RateLimitLog).filter(
        ((RateLimitLog.ip_address == ip) | (RateLimitLog.identifier == identifier)),
        RateLimitLog.success == True
    ).order_by(RateLimitLog.timestamp.desc()).first()

    success_cutoff = last_success.timestamp if last_success else window_start
    query_start = max(success_cutoff, window_start)

    # 2. Count consecutive failed attempts since query_start
    failures_query = db.query(RateLimitLog).filter(
        ((RateLimitLog.ip_address == ip) | (RateLimitLog.identifier == identifier)),
        RateLimitLog.success == False,
        RateLimitLog.timestamp >= query_start
    )
    
    consecutive_failures = failures_query.count()

    # 3. Calculate exponential backoff block time if failures exceed thresholds
    if consecutive_failures >= max_attempts:
        exponent = consecutive_failures - max_attempts
        delay = base_delay * (backoff_factor ** exponent)
        delay = min(delay, max_delay)

        last_failure = db.query(RateLimitLog).filter(
            ((RateLimitLog.ip_address == ip) | (RateLimitLog.identifier == identifier)),
            RateLimitLog.success == False
        ).order_by(RateLimitLog.timestamp.desc()).first()

        if last_failure:
            elapsed = (now - last_failure.timestamp).total_seconds()
            remaining = delay - elapsed
            if remaining > 0:
                logger.warning(
                    f"Blocked rate-limited authentication attempt for IP {ip} / Account {identifier}. "
                    f"Remaining delay: {int(remaining)}s"
                )
                raise HTTPException(
                    status_code=429,
                    detail=f"Too many failed attempts. Please retry after {int(remaining)} seconds.",
                    headers={"Retry-After": str(int(remaining))}
                )

def log_auth_attempt(ip: str, identifier: str, endpoint: str, success: bool, db: Session):
    """
    Log an authentication attempt.
    """
    log_entry = RateLimitLog(
        ip_address=ip,
        identifier=identifier,
        endpoint=endpoint,
        success=success
    )
    db.add(log_entry)
    db.commit()
