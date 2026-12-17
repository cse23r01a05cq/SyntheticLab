"""API v1 router aggregation."""

from fastapi import APIRouter

from app.api.v1.endpoints import (
    analyses,
    analytics,
    auth,
    concept_tests,
    health,
    interviews,
    personas,
    projects,
    reports,
    simulations,
    users,
)

api_router = APIRouter()
api_router.include_router(health.router, tags=["System & Health"])
api_router.include_router(auth.router, prefix="/auth", tags=["Authentication"])
api_router.include_router(users.router, prefix="/users", tags=["Users"])
api_router.include_router(projects.router, prefix="/projects", tags=["Research Projects"])
api_router.include_router(personas.router, tags=["Synthetic Personas"])
api_router.include_router(interviews.router, tags=["AI Interviews"])
api_router.include_router(simulations.router, tags=["Multi-Agent Simulations"])
api_router.include_router(concept_tests.router, tags=["Product Concept Testing"])
api_router.include_router(analyses.router, tags=["AI Research Analysis"])
api_router.include_router(analytics.router, tags=["Research Analytics"])
api_router.include_router(reports.router, tags=["Research Reports"])
