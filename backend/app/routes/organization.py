from fastapi import APIRouter, Depends, HTTPException,Query
from typing import Any,List,Optional
import hashlib
from datetime import datetime, timezone
from ..services.database import get_database
from ..models.Organization import OrganizationCreate, OrganizationResponse
from ..models.voter import VoterBase

from passlib.context import CryptContext
from bson import ObjectId

router = APIRouter(prefix="/api/organizations",tags=["Organizations"])
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


@router.get("/")
async def get_organizations(
    db: Any = Depends(get_database)
):
    organizations = await db.organizations.find().to_list(100)

    formatted_organizations = []

    for org in organizations:
        formatted_organizations.append({
            "id": str(org["_id"]),
            "name": org.get("name"),
            "positions": org.get("positions", []),
            "voterCount": org.get("voterCount"),
            "logo_url": org.get("logo_url"),
            "theme_color": org.get("theme_color"),
            "theme_text_color": org.get("theme_text_color"),
            "candidate_rule": org.get("candidate_rule", "by_position"),
            "max_selections": org.get("max_selections"),
            "report_bg_url": org.get("report_bg_url"),
            "created_at": org.get("created_at")
        })

    return {
        "total": len(formatted_organizations),
        "organizations": formatted_organizations
    }



@router.get("/settings/{organization_id}")
async def get_organization_settings(
    organization_id: str,
    db: Any = Depends(get_database)
):
    organization = await db.organizations.find_one({
        "_id": ObjectId(organization_id)
    })

    if not organization:
        raise HTTPException(status_code=404, detail="Organization not found")

    organization["_id"] = str(organization["_id"])

    return organization



@router.post("/bulk-upload")
async def bulk_upload_voters(
    data: VoterBase,
    db: Any = Depends(get_database)
):
    imported = 0
    skipped = 0

    for voter in data.voters:
        try:

            # منع التكرار
            existing_voter = await db.voters.find_one({
                "VoterId": voter.voter_id
            })

            if existing_voter:
                skipped += 1
                continue

            voter_doc = {
                "VoterId": voter.voter_id,
                "VoterName": voter.full_name,

                "MembershipType": voter.membership_type,

                "phone": voter.mobile or "",
                "address": voter.address or "",

               # "Age": voter.age,

                "isEligible": False,
                "hasVoted": False,

                "created_at": datetime.now()
            }

            await db.voters.insert_one(voter_doc)

            imported += 1

        except Exception as e:
            print(f"Error importing voter: {e}")
            skipped += 1

    return {
        "message": f"{imported} voters imported successfully",
        "imported": imported,
        "skipped": skipped
    }

@router.post("/create", response_model=OrganizationResponse)

async def create_organization(

    payload: OrganizationCreate,
    db: Any = Depends(get_database)
):

    # 1. Check if organization already exists
    existing = await db.organizations.find_one({
        "name": payload.name
    })

    if existing:
        raise HTTPException(
            status_code=409,
            detail="Organization already exists"
        )
    

    existing = await db.admin.find_one({
        "username": payload.name
    })

    if existing:
        raise HTTPException(
            status_code=409,
            detail="username already exists"
        )


    # 2. Validate max_selections when rule is by_name
    if payload.candidate_rule == "by_name":
        if payload.max_selections is None or payload.max_selections < 1:
            raise HTTPException(
                status_code=422,
                detail="max_selections must be at least 1 when candidate_rule is 'by_name'"
            )


    # 2. Create organization document
    organization_doc = {
        "name": payload.name,

        "positions": payload.positions,

        "voterCount" : payload.voterCount,

        "logo_url": payload.logo_url,

        "theme_color": payload.theme_color,
        "theme_text_color": payload.theme_text_color,

        "report_bg_url": payload.report_bg_url,

        "min_age": payload.min_age,

        "candidate_rule": payload.candidate_rule,
        "max_selections": payload.max_selections if payload.candidate_rule == "by_name" else None,
        "membership_required": payload.membership_required,
        "allow_incomplete_membership": payload.allow_incomplete_membership,

        "created_at": datetime.now(timezone.utc)
    }

    # 3. Save organization
    result = await db.organizations.insert_one(
        organization_doc
    )

    organization_id = str(result.inserted_id)

    # 4. Create default admin
    admin_doc = {
        "organization_id": organization_id,

        "username": payload.admin_username,

        "password": pwd_context.hash(
            payload.admin_password
        ),

        "role": "admin",

        "created_at": datetime.now(timezone.utc)
    }

    await db.admin.insert_one(admin_doc)

    # 5. Create default election settings
    election_doc = {
        "organization_id": organization_id,

        "is_locked": False,
        "is_open": False,

        "created_at": datetime.now(timezone.utc)
    }

    await db.settings.insert_one(election_doc)

    # 6. Return created organization
    created_organization = await db.organizations.find_one({
        "_id": result.inserted_id
    })


    return OrganizationResponse.model_validate(
        created_organization
    )


