import asyncio
import logging
import re
import hmac
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException, Header, BackgroundTasks
from app.config import CRON_SECRET, AUTO_SYNC_SECRET
from app.tasks.crawler_task import run_crawler_task
from app.tasks.cleanup_task import run_cleanup_task

router = APIRouter()
logger = logging.getLogger(__name__)
_batch_runs: dict[str, dict] = {}
_batch_lock = asyncio.Lock()
_daily_calc_lock = asyncio.Lock()
_ACTIVE_BATCH_STATUSES = frozenset({"accepted", "running"})


def _prune_batch_runs(max_entries: int = 20) -> None:
    """Evict only finished batch entries so queued/running jobs never KeyError."""
    if len(_batch_runs) <= max_entries:
        return
    removable = [
        run_id for run_id, info in _batch_runs.items()
        if info.get("status") not in _ACTIVE_BATCH_STATUSES
    ]
    overflow = len(_batch_runs) - max_entries
    for old_id in removable[:overflow]:
        _batch_runs.pop(old_id, None)


async def _run_batch_with_status(run_id: str):
    run = _batch_runs.get(run_id)
    if run is None:
        run = {"status": "running", "stage": "starting"}
        _batch_runs[run_id] = run
    else:
        run["status"] = "running"
    try:
        result = await run_crawler_task(lambda stage: run.update(stage=stage), aggregate=False)
        run.update(status="completed", result=result)
    except Exception as exc:
        logger.exception("Crawler batch %s failed at %s", run_id, run.get("stage"))
        message = str(getattr(exc, "message", exc))
        column = re.search(r'null value in column "([a-z_]+)"', message)
        run.update(status="failed", error_type=type(exc).__name__,
                   error_code=str(getattr(exc, "code", "")),
                   error_column=column.group(1) if column else None)
    except BaseException as exc:
        run.update(status="failed", error_type=type(exc).__name__, error_code="", error_column=None)
        raise


async def _run_batch_and_release(run_id: str):
    try:
        await _run_batch_with_status(run_id)
    finally:
        if _batch_lock.locked():
            _batch_lock.release()


async def _run_daily_calc_and_release():
    from app.scripts.daily_calc import run_daily_calculation
    try:
        await asyncio.to_thread(run_daily_calculation)
    finally:
        if _daily_calc_lock.locked():
            _daily_calc_lock.release()

def verify_cron_secret(cron_secret: str | None = Header(None)):
    """
    リクエストヘッダーの CRON_SECRET を検証する依存関係
    """
    if not CRON_SECRET or not cron_secret or not hmac.compare_digest(cron_secret, CRON_SECRET):
        raise HTTPException(status_code=401, detail="Unauthorized")
    return cron_secret

@router.get("/ping")
async def ping():
    """
    Wake-up Pingエンドポイント。Renderのスリープ解除用。
    """
    return {"status": "ok"}


def verify_auto_sync_secret(auto_sync_secret: str | None = Header(None)):
    if not AUTO_SYNC_SECRET or not auto_sync_secret or not hmac.compare_digest(auto_sync_secret, AUTO_SYNC_SECRET):
        raise HTTPException(status_code=401, detail="Unauthorized")


@router.post("/api/cron/auto-sync")
async def trigger_auto_sync(secret: None = Depends(verify_auto_sync_secret)):
    """
    プレイヤー自動同期エンドポイント。
    Cloud Run のリクエストベース課金でレスポンス後の CPU スロットリングを避けるため、
    pg_net タイムアウト(50秒)内に収まるようリクエスト内で完結させる。
    """
    from app.services.player_auto_sync import run_auto_sync_task
    return await run_auto_sync_task(timeout_seconds=45.0)

@router.post("/api/cron/run-batch")
async def trigger_batch(
    background_tasks: BackgroundTasks,
    sync: bool = True,
    secret: str = Depends(verify_cron_secret),
):
    """
    バッチ起動トリガー。
    デフォルトでリクエスト内にクローラー完了まで同期実行して結果を返す
    （Cloud Run のリクエストベース課金および複数インスタンス構成対応）。
    """
    if _batch_lock.locked():
        raise HTTPException(status_code=409, detail="Crawler batch is already running")
    await _batch_lock.acquire()
    run_id = uuid4().hex
    _batch_runs[run_id] = {"status": "accepted", "stage": "queued"}
    _prune_batch_runs(20)
    if sync:
        try:
            await _run_batch_with_status(run_id)
            return _batch_runs.pop(run_id, {"status": "failed", "stage": "unknown"})
        finally:
            if _batch_lock.locked():
                _batch_lock.release()
    background_tasks.add_task(_run_batch_and_release, run_id)
    return {"status": "accepted", "run_id": run_id}


@router.get("/api/cron/batch-status/{run_id}")
async def batch_status(run_id: str, secret: str = Depends(verify_cron_secret)):
    run = _batch_runs.get(run_id)
    if run is None:
        raise HTTPException(status_code=404, detail="Batch status unavailable")
    return run

@router.post("/api/cron/db-cleanup")
async def trigger_cleanup(secret: str = Depends(verify_cron_secret)):
    """
    60日超の戦績を削除し、完了結果をワークフローへ返す。
    """
    result = await run_cleanup_task()
    return {"status": "completed", **result}

@router.post("/api/cron/daily-calc")
async def trigger_daily_calc(
    background_tasks: BackgroundTasks,
    sync: bool = True,
    secret: str = Depends(verify_cron_secret),
):
    """
    統計集計起動トリガー。
    Cloud Run のリクエストベース課金でレスポンス後の CPU スロットリングを避けるため、
    デフォルトでリクエスト内に同期実行して完了結果を返す。
    """
    from app.scripts.daily_calc import run_daily_calculation
    if _daily_calc_lock.locked():
        raise HTTPException(status_code=409, detail="Daily calculation is already running")
    await _daily_calc_lock.acquire()
    if sync:
        try:
            result = await asyncio.to_thread(run_daily_calculation)
            return {"status": "completed", "result": result}
        finally:
            if _daily_calc_lock.locked():
                _daily_calc_lock.release()
    background_tasks.add_task(_run_daily_calc_and_release)
    return {"status": "accepted", "message": "Daily Calculation task is now running in the background."}
