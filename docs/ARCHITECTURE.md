# SyntheticLab – Complete System Architecture & Design

## 1. System Architecture

SyntheticLab follows a decoupled, layered client–server architecture:

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Frontend SPA (React 19 + TypeScript)                 │
│  Vite • Tailwind CSS • React Router • Recharts • Lucide Icons           │
│  Pages: Landing, Auth, Dashboard, Projects, Personas, Interview,        │
│         Multi-Agent Sim, Concept Testing, Analytics, Reports, History   │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │ HTTPS / JSON (JWT Bearer)
┌────────────────────────────────────▼────────────────────────────────────┐
│                       FastAPI REST API Layer (/api/v1)                  │
│  CORS • Request Logging • Pydantic v2 Validation • JWT Auth Dependency  │
│  Routers: auth, users, projects, personas, interviews, simulations,     │
│           concept_tests, analyses, reports, analytics, health           │
└───────────────┬─────────────────────────────────────────┬───────────────┘
                │                                         │
┌───────────────▼───────────────────────┐   ┌─────────────▼───────────────┐
│        Domain & Data Services         │   │     AI Orchestration Layer  │
│  Ownership guards, pagination,        │   │  Configurable LLMProvider   │
│  ReportLab PDF builder, aggregations  │   │  (OpenAI/Anthropic/Gemini/  │
└───────────────┬───────────────────────┘   │   Explicit Demo Fallback)   │
                │                           │  • PersonaGeneratorService  │
                │                           │  • InterviewEngineService   │
                │                           │  • MultiAgentSimulator      │
                │                           │  • ConceptTesterService     │
                │                           │  • ResearchAnalyzerService  │
                │                           │  • Sentiment & TF-IDF NLP   │
                │                           └─────────────┬───────────────┘
┌───────────────▼─────────────────────────────────────────▼───────────────┐
│                     MongoDB / MongoDB Atlas (PyMongo)                   │
│  Collections: users, research_projects, personas, interviews,           │
│  interview_messages, simulation_sessions, concept_tests,                │
│  research_analyses, research_reports                                    │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Database Schema (MongoDB Collections)

1. `users`: `_id`, `email` (unique index), `full_name`, `role`, `organization`, `hashed_password`, `preferences`, `is_active`, `created_at`, `updated_at`.
2. `research_projects`: `_id`, `user_id` (index), `project_name`, `product_name`, `product_description`, `product_category`, `target_audience`, `age_range`, `geographic_location`, `research_objective`, `research_questions[]`, `target_persona_count`, `status`, `created_at`, `updated_at`.
3. `personas`: `_id`, `project_id` (index), `user_id` (index), `name`, `age`, `occupation`, `location`, `education`, `income_range`, `lifestyle`, `technology_familiarity`, `shopping_behavior`, `goals_motivations[]`, `frustrations_pain_points[]`, `product_preferences[]`, `decision_making_behavior`, `personality_traits[]`, `communication_style`, `product_expectations[]`, `segment_label`, `is_simulated: true`, `generation_mode`, `created_at`, `updated_at`.
4. `interviews`: `_id`, `project_id` (index), `user_id` (index), `persona_id` (index), `title`, `status`, `message_count`, `last_message_at`, `created_at`, `updated_at`.
5. `interview_messages`: `_id`, `interview_id` (index), `project_id`, `user_id`, `role` (`researcher` | `persona`), `content`, `sentiment_label`, `sentiment_score`, `is_simulated`, `generation_mode`, `model_used`, `created_at`.
6. `simulation_sessions`: `_id`, `project_id` (index), `user_id` (index), `question`, `persona_ids[]`, `responses[]` (`persona_id`, `persona_name`, `segment_label`, `answer`, `sentiment_label`, `sentiment_score`, `key_points[]`, `is_simulated`, `generation_mode`), `aggregated_analysis` (`common_preferences[]`, `different_opinions[]`, `frequent_problems[]`, `positive_reactions[]`, `negative_reactions[]`, `feature_requests[]`, `potential_objections[]`), `created_at`.
7. `concept_tests`: `_id`, `project_id` (index), `user_id` (index), `concept_title`, `concept_description`, `target_feature`, `persona_ids[]`, `evaluations[]` (`persona_id`, `persona_name`, `segment_label`, `overall_appeal` 1-10, `perceived_usefulness` 1-10, `ease_of_use` 1-10, `expected_value` 1-10, `likelihood_to_try` 1-10, `concerns[]`, `suggested_improvements[]`, `summary_feedback`, `is_simulated`), `segment_comparison[]`, `disclaimer`, `created_at`.
8. `research_analyses`: `_id`, `project_id` (index), `user_id` (index), `source_counts`, `sentiment_breakdown` (`positive`, `neutral`, `negative`), `common_pain_points[]`, `requested_features[]`, `user_expectations[]`, `recurring_themes[]`, `segment_differences[]`, `improvement_opportunities[]`, `semantic_clusters[]`, `is_simulated: true`, `created_at`.
9. `research_reports`: `_id`, `project_id` (index), `user_id` (index), `title`, `analysis_id`, `report_snapshot`, `disclaimer`, `created_at`.

## 3. API Endpoint Design (`/api/v1`)

- **Health**: `GET /health`, `GET /system/info`
- **Auth & Users**: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`, `PATCH /users/me`
- **Projects**: `POST /projects`, `GET /projects`, `GET /projects/{id}`, `PATCH /projects/{id}`, `DELETE /projects/{id}`
- **Personas**: `POST /projects/{id}/personas/generate`, `GET /projects/{id}/personas`, `GET /personas/{id}`, `PATCH /personas/{id}`, `POST /personas/{id}/regenerate`, `DELETE /personas/{id}`
- **Interviews**: `POST /projects/{id}/interviews`, `GET /projects/{id}/interviews`, `GET /interviews/{id}`, `POST /interviews/{id}/messages`, `DELETE /interviews/{id}`
- **Multi-Agent Simulations**: `POST /projects/{id}/simulations`, `GET /projects/{id}/simulations`, `GET /simulations/{id}`, `DELETE /simulations/{id}`
- **Concept Tests**: `POST /projects/{id}/concept-tests`, `GET /projects/{id}/concept-tests`, `GET /concept-tests/{id}`, `DELETE /concept-tests/{id}`
- **AI Analysis**: `POST /projects/{id}/analyses`, `GET /projects/{id}/analyses`, `GET /analyses/{id}`
- **Analytics**: `GET /analytics/overview`, `GET /projects/{id}/analytics`
- **Reports**: `POST /projects/{id}/reports`, `GET /projects/{id}/reports`, `GET /reports/{id}`, `GET /reports/{id}/pdf`, `DELETE /reports/{id}`
