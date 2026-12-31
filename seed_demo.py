"""Seed the dedicated prototype account after its first sign-in."""

import asyncio
from uuid import uuid4

from sqlalchemy import select

from app.models.database import AsyncSessionLocal, ScenarioDB, UserDB
from app.models.schemas import DigitalGroup, EventScenarioInput, RenewableInstrument
from app.routers.scenarios import _save_result
from app.services.emissions_engine import calculate_scenario
from tests.helpers import SEEDED_SCENARIO_PAYLOAD


async def seed():
    async with AsyncSessionLocal() as session:
        email = "demo@cutcarbon.com"
        if session.get_bind().dialect.name == "sqlite":
            email = "demo@cutcarbon.example"
        user = (await session.scalars(
            select(UserDB).where(UserDB.email == email).with_for_update()
        )).one_or_none()
        if user is None:
            raise SystemExit(f"Sign in as {email} before seeding.")
        existing = set(await session.scalars(
            select(ScenarioDB.name).where(ScenarioDB.user_id == user.id)
        ))
        for label, flights, renewables in [
            ("Baseline", 40, 10),
            ("Renewable venue", 40, 100),
            ("Hybrid attendance", 10, 100),
        ]:
            name = f"APAC Summit · {label}"
            if name in existing:
                continue
            payload = EventScenarioInput.model_validate({**SEEDED_SCENARIO_PAYLOAD, "name": name})
            payload.travel_segments[0].attendees = flights
            payload.venue_energy.renewable_pct = renewables
            if renewables == 100:
                payload.venue_energy.renewable_instrument = RenewableInstrument.REC
            payload.digital = DigitalGroup(virtual_attendees=40 - flights)
            payload.attendees -= payload.digital.virtual_attendees
            payload = EventScenarioInput.model_validate(payload.model_dump())
            result = calculate_scenario(payload)
            session.add(_save_result(uuid4().hex, result, payload, user.id))
        await session.commit()


if __name__ == "__main__":
    asyncio.run(seed())
