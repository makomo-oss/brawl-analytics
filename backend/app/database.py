import os
import threading
from dotenv import load_dotenv
from supabase import create_client, Client
import logging

load_dotenv()

logger = logging.getLogger(__name__)

SUPABASE_URL = os.getenv("SUPABASE_URL", "")
SUPABASE_KEY = os.getenv("SUPABASE_KEY", "")

_db_client: Client | None = None
_db_lock = threading.Lock()


def get_db() -> Client:
    """
    Supabase クライアントのシングルトンインスタンスを返却する。

    Why: 毎リクエストで create_client() を呼ぶとクライアント生成オーバーヘッド
    および不要なセッション再構築が発生するため、インスタンスをキャッシュして再利用する。
    """
    global _db_client
    if _db_client is not None:
        return _db_client

    with _db_lock:
        if _db_client is not None:
            return _db_client

        url = SUPABASE_URL or os.getenv("SUPABASE_URL", "")
        key = SUPABASE_KEY or os.getenv("SUPABASE_KEY", "")
        if not url or not key:
            logger.error("Supabase credentials not found in environment variables.")
            raise RuntimeError("Supabase credentials (SUPABASE_URL, SUPABASE_KEY) are not configured.")

        _db_client = create_client(url, key)
        return _db_client
