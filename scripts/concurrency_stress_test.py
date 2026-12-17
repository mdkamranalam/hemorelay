"""50-way live concurrent claim stress test against API Gateway."""

from __future__ import annotations

import argparse
import asyncio
import uuid
from collections import Counter

import httpx


async def _fire_claim(
    client: httpx.AsyncClient,
    url: str,
    token: str,
    unit_id: str,
    version: int,
) -> tuple[int, dict, str]:
    idem_key = str(uuid.uuid4())
    resp = await client.post(
        f"{url.rstrip('/')}/transfers/claim",
        json={"units": [{"unitId": unit_id, "version": version}], "reason": "50-way concurrency stress test"},
        headers={"Authorization": f"Bearer {token}", "Idempotency-Key": idem_key},
        timeout=30.0,
    )
    return resp.status_code, resp.json(), idem_key


async def run_stress_test(api_url: str, token: str, unit_id: str, version: int, concurrency: int) -> None:
    async with httpx.AsyncClient() as client:
        tasks = [_fire_claim(client, api_url, token, unit_id, version) for _ in range(concurrency)]
        results = await asyncio.gather(*tasks)

    counts = Counter(r[0] for r in results)
    print(f"Concurrency={concurrency} | Status counts: {dict(counts)}")

    winners = [r for r in results if r[0] in (200, 201)]
    conflicts = [r for r in results if r[0] == 409]
    assert len(winners) == 1, f"Expected exactly 1 winner, got {len(winners)}"
    assert len(conflicts) == concurrency - 1, f"Expected {concurrency - 1} conflicts, got {len(conflicts)}"

    # Verify idempotent replay using winning Idempotency-Key
    win_idem = winners[0][2]
    win_transfer_id = winners[0][1]["transfer"]["transferId"]
    async with httpx.AsyncClient() as client:
        for i in range(5):
            r = await client.post(
                f"{api_url.rstrip('/')}/transfers/claim",
                json={"units": [{"unitId": unit_id, "version": version}], "reason": "50-way concurrency stress test"},
                headers={"Authorization": f"Bearer {token}", "Idempotency-Key": win_idem},
                timeout=30.0,
            )
            assert r.status_code in (200, 201)
            assert r.json()["transfer"]["transferId"] == win_transfer_id, f"Idempotent replay {i + 1} mismatched!"
    print(f"PASS: 1 winner ({win_transfer_id}), {len(conflicts)} x 409 conflicts, 0 double allocations, 5/5 idempotent.")


def main() -> None:
    parser = argparse.ArgumentParser(description="50-way concurrent claim test for HemoRelay.")
    parser.add_argument("--api-url", required=True)
    parser.add_argument("--token", required=True)
    parser.add_argument("--unit-id", required=True)
    parser.add_argument("--version", type=int, default=1)
    parser.add_argument("--concurrency", type=int, default=50)
    args = parser.parse_args()

    asyncio.run(run_stress_test(args.api_url, args.token, args.unit_id, args.version, args.concurrency))


if __name__ == "__main__":
    main()
