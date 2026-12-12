from fastapi import APIRouter

from accountable.repo import deletes
from accountable.repo import organizations as repo
from accountable.routers.deps import Db, Listing, Me, Today
from accountable.schemas import OrganizationIn, OrganizationPatch

router = APIRouter(prefix="/organizations", tags=["organizations"])


@router.get("")
def list_organizations(db: Db, params: Listing):
    return repo.list_organizations(db, params)


@router.post("", status_code=201)
def create_organization(db: Db, data: OrganizationIn, me: Me):
    return repo.create_organization(db, data, me.id)


@router.get("/{organization_id}")
def get_organization(db: Db, organization_id: int, today: Today):
    return repo.get_organization(db, organization_id, today)


@router.patch("/{organization_id}")
def update_organization(db: Db, organization_id: int, patch: OrganizationPatch, me: Me):
    return repo.update_organization(db, organization_id, patch, me.id)


@router.delete("/{organization_id}", status_code=204)
def delete_organization(db: Db, organization_id: int, me: Me):
    deletes.delete_organization(db, organization_id, me.id)


@router.get("/{organization_id}/delete-impact")
def delete_impact(db: Db, organization_id: int):
    return deletes.organization_impact(db, organization_id)
