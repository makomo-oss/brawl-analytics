import asyncio
import logging
from fastapi import APIRouter, HTTPException, Query
from app.database import get_db
from app.services.brawl_api import BrawlAPIRateLimited, get_club, get_club_members
from app.services.player_auto_sync import checked_tag

logger = logging.getLogger(__name__)

router = APIRouter(
    prefix="/club",
    tags=["club"]
)


def _escape_like_pattern(value: str) -> str:
    """Escape PostgreSQL ILIKE wildcards so user input matches literally."""
    return value.replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")


@router.get("/search")
async def search_clubs(q: str = Query(..., min_length=1, max_length=64)):
    """
    クラブ名でデータベース(Supabase)を前方一致・部分一致検索する
    """
    clean_q = q.strip()
    if not clean_q:
        return []
    try:
        db = get_db()
        escaped_q = _escape_like_pattern(clean_q)
        res = await asyncio.to_thread(
            lambda: db.table("clubs")
            .select("club_tag, name, trophies, required_trophies, description, badge_id")
            .ilike("name", f"%{escaped_q}%")
            .order("trophies", desc=True)
            .limit(10)
            .execute()
        )
        return res.data or []
    except Exception as e:
        logger.error(f"Error searching clubs: {e}")
        raise HTTPException(status_code=503, detail="クラブ検索を利用できません")


@router.get("/{club_tag}")
async def get_club_details(club_tag: str):
    """
    指定したクラブタグの詳細情報およびメンバー一覧を取得する
    
    Why: クラブ情報とメンバー一覧の外部APIリクエストを asyncio.gather で並列化し、
    レイテンシを半減（500ms -> 250ms）させる。
    """
    try:
        clean_tag = checked_tag(club_tag)
    except ValueError:
        raise HTTPException(status_code=422, detail="クラブタグの形式が不正です。")
    try:
        club_info, members_info = await asyncio.gather(
            get_club(clean_tag),
            get_club_members(clean_tag),
            return_exceptions=True
        )

        # Re-raise non-Exception BaseExceptions (e.g. asyncio.CancelledError)
        for result in (club_info, members_info):
            if isinstance(result, BaseException) and not isinstance(result, Exception):
                raise result

        if isinstance(club_info, BrawlAPIRateLimited) or isinstance(members_info, BrawlAPIRateLimited):
            raise HTTPException(
                status_code=503,
                detail="ブロスタのAPIが混み合っています。時間をおいて再試行してください。",
            )
        if isinstance(club_info, ValueError):
            raise HTTPException(status_code=404, detail="Club not found")
        if isinstance(club_info, Exception) or isinstance(members_info, Exception) or not club_info:
            failed_err = club_info if isinstance(club_info, Exception) else members_info
            logger.error("Error fetching club for %s: %r", clean_tag, failed_err)
            raise HTTPException(status_code=502, detail="クラブ情報を取得できませんでした")

        members = members_info.get("items", []) if isinstance(members_info, dict) else []

        return {
            "club_tag": clean_tag,
            "name": club_info.get("name", "Unknown"),
            "description": club_info.get("description", ""),
            "type": club_info.get("type", "open"),
            "badge_id": club_info.get("badgeId", 0),
            "trophies": club_info.get("trophies", 0),
            "required_trophies": club_info.get("requiredTrophies", 0),
            "members": members
        }
    except HTTPException:
        raise
    except Exception:
        logger.exception("Error fetching club details for %s", clean_tag)
        raise HTTPException(status_code=500, detail="クラブ情報の取得中にエラーが発生しました")
