from typing import Annotated

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field, StringConstraints
from app.algorithm.recommender import recommend_picks

router = APIRouter(prefix="/match", tags=["Match"])

BrawlerId = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=64)]


class PickRequest(BaseModel):
    map_id: str = Field(..., min_length=1, max_length=100)
    mode: str = Field(..., min_length=1, max_length=64)
    allies: list[BrawlerId] = Field(default_factory=list, max_length=5)
    opponents: list[BrawlerId] = Field(default_factory=list, max_length=5)
    bans: list[BrawlerId] = Field(default_factory=list, max_length=12)
    pick_turn: int = Field(ge=1, le=6)
    is_proxy_pick: bool


@router.post("/recommend")
def get_recommendations(req: PickRequest):
    recs = recommend_picks(
        req.map_id, req.mode, req.allies, req.opponents, req.pick_turn, req.is_proxy_pick, req.bans
    )
    return {"recommendations": recs}


@router.get("/{match_id}/simulate")
def get_simulation(match_id: str):
    raise HTTPException(status_code=501, detail="勝率改善シミュレーションは未検証のため提供していません")
