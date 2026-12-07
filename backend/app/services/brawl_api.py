import httpx
import logging
import asyncio
import time
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from app.config import BRAWL_API_TOKEN, BRAWL_API_PROXY, BRAWL_API_BASE_URL

logger = logging.getLogger(__name__)

# シングルトン HTTP クライアントの参照（イベントループ単位で整合を保つ）
_http_client: httpx.AsyncClient | None = None
_http_client_loop: asyncio.AbstractEventLoop | None = None
_rate_limited_until = 0.0

def get_http_client() -> httpx.AsyncClient:
    """
    HTTPコネクションプールを持つシングルトン httpx.AsyncClient を取得する。
    
    Why: リクエスト毎に AsyncClient を生成・破棄すると毎回 TCP/TLS ハンドシェイク（50-200ms）
    が発生するため、永続的な接続プールを再利用してレイテンシを最小化する。
    """
    global _http_client, _http_client_loop
    try:
        current_loop = asyncio.get_running_loop()
    except RuntimeError:
        current_loop = None

    loop_changed = (
        _http_client_loop is not None
        and (
            _http_client_loop.is_closed()
            or (current_loop is not None and _http_client_loop is not current_loop)
        )
    )
    if _http_client is None or _http_client.is_closed or loop_changed:
        proxy = BRAWL_API_PROXY if BRAWL_API_PROXY else None
        limits = httpx.Limits(max_keepalive_connections=20, max_connections=50, keepalive_expiry=30.0)
        timeout = httpx.Timeout(connect=3.0, read=8.0, write=3.0, pool=3.0)
        _http_client = httpx.AsyncClient(
            proxy=proxy,
            verify=True,
            timeout=timeout,
            limits=limits
        )
        _http_client_loop = current_loop
    return _http_client

async def close_http_client() -> None:
    """シャットダウン時に HTTP クライアントを安全にクローズする"""
    global _http_client, _http_client_loop
    client = _http_client
    _http_client = None
    _http_client_loop = None
    if client is not None and not client.is_closed:
        await client.aclose()

class BrawlAPIError(RuntimeError):
    """The upstream service failed; never substitute synthetic production data."""

class BrawlAPIRateLimited(BrawlAPIError):
    """The shared upstream client is temporarily rate limited."""

class BrawlBattlelogNotFound(BrawlAPIError):
    """The upstream battlelog is unavailable for this tag."""


_MAX_RETRY_AFTER_SECONDS = 300.0


def _retry_delay(header: str | None) -> float:
    raw = header.strip() if header else ""
    if raw and raw.isascii() and raw.isdecimal() and len(raw) <= 10:
        return float(min(_MAX_RETRY_AFTER_SECONDS, max(1, int(raw))))
    if raw:
        try:
            retry_at = parsedate_to_datetime(raw)
            if retry_at.tzinfo is None:
                retry_at = retry_at.replace(tzinfo=timezone.utc)
            else:
                retry_at = retry_at.astimezone(timezone.utc)
            delay = (retry_at - datetime.now(timezone.utc)).total_seconds()
            return float(min(_MAX_RETRY_AFTER_SECONDS, max(1.0, delay)))
        except (TypeError, ValueError, OverflowError):
            pass
    return 30.0


def is_rate_limited() -> bool:
    """Return True while the shared upstream client is in a 429 cooldown window."""
    return time.monotonic() < _rate_limited_until


async def _get_url(url: str, resource_label: str, not_found_kind: str | None = None):
    global _rate_limited_until
    for attempt in range(3):
        if time.monotonic() < _rate_limited_until:
            raise BrawlAPIRateLimited("Brawl API returned HTTP 429 (cooldown active)")
        try:
            response = await get_http_client().get(url, headers={
                "Authorization": f"Bearer {BRAWL_API_TOKEN}", "Accept": "application/json"
            })
            response.raise_for_status()
            return response.json()
        except httpx.HTTPStatusError as exc:
            status = exc.response.status_code
            if status == 429:
                retry_at = time.monotonic() + _retry_delay(exc.response.headers.get("Retry-After"))
                _rate_limited_until = max(_rate_limited_until, retry_at)
                raise BrawlAPIRateLimited(f"Brawl API returned HTTP 429 for {resource_label}") from exc
            if status == 404 and not_found_kind:
                if not_found_kind == "battlelog":
                    raise BrawlBattlelogNotFound("Brawl API returned HTTP 404 for players/battlelog") from exc
                raise ValueError("Player not found" if not_found_kind == "players" else "Club not found") from exc
            if status not in (500, 502, 503, 504) or attempt == 2:
                raise BrawlAPIError(f"Brawl API returned HTTP {status}") from exc
        except httpx.RequestError as exc:
            if attempt == 2:
                raise BrawlAPIError("Brawl API is unavailable") from exc
        await asyncio.sleep(0.5 * (2 ** attempt))


async def _get_resource(path: str, tag: str, suffix: str = ""):
    clean_tag = tag.replace("%23", "").replace("#", "").strip().upper()
    from urllib.parse import quote
    url = f"{BRAWL_API_BASE_URL}/{path}/%23{quote(clean_tag, safe='')}{suffix}"
    not_found_kind = "battlelog" if suffix == "/battlelog" else path
    return await _get_url(url, f"{path}{suffix}", not_found_kind=not_found_kind)


async def get_brawlers():
    return await _get_url(f"{BRAWL_API_BASE_URL}/brawlers", "brawlers")


async def get_player_rankings(country_code: str = "global", limit: int = 20):
    code = str(country_code or "global").strip()
    if code.lower() == "global":
        code = "global"
    elif len(code) == 2 and code.isascii() and code.isalpha():
        code = code.upper()
    else:
        raise ValueError("Invalid ranking country code")
    bounded_limit = max(1, min(int(limit), 200))
    return await _get_url(
        f"{BRAWL_API_BASE_URL}/rankings/{code}/players?limit={bounded_limit}",
        f"rankings/{code}/players",
    )


async def get_player_battlelog(player_tag: str):
    return await _get_resource("players", player_tag, "/battlelog")

async def get_player(player_tag: str):
    return await _get_resource("players", player_tag)

async def get_club_members(club_tag: str):
    return await _get_resource("clubs", club_tag, "/members")

async def get_club(club_tag: str):
    return await _get_resource("clubs", club_tag)
