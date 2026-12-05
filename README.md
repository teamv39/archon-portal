# Archon Portal (`archon-portal`)

[![License](https://img.shields.io/badge/License-Apache_2.0-blue.svg)](LICENSE)

Клиентская витрина enterprise-платформы docs-as-code и AI-native Source of Truth **Archon** ([teamv39/archon](https://github.com/teamv39/archon)).

---

## Архитектура и стек

Витрина реализована по паттерну **React SPA + BFF на Node.js/TypeScript**:

* **Web UI (SPA):** React 18+, Vite, TypeScript, Tailwind CSS, компонентная база `shadcn/ui`, таблицы `TanStack Table`, интерактивные диаграммы `@likec4/diagrams`.
* **BFF (Backend-for-Frontend):** Fastify, TypeScript, защита периметра (CORS, Helmet, Rate-limit, Token Handler / HttpOnly cookies), Mock API сервер с синтетическими фикстурами.
* **Инфраструктура:** Dockerfile (многоэтапная сборка SPA и BFF), локальный `docker-compose.yml`, CI в GitHub Actions.

---

## Команда разработки витрины

* **Артем ([@dusk190](https://github.com/dusk190))** — Tech Lead / Fullstack & BFF Lead
* **Кирилл ([@KiRyXaIvaNov](https://github.com/KiRyXaIvaNov))** — Frontend Lead
* **Егор ([@Bruuhher](https://github.com/Bruuhher))** — DevOps / Infra
* **Екатерина ([@katyaand007](https://github.com/katyaand007)) — UX/UI Designer
* **Денис ([@ischademadda](https://github.com/ischademadda))** — Scrum Master & System Architect

---

## Проектное управление и документация

* **Доска задач:** [GitHub Project #3: archon-portal](https://github.com/orgs/teamv39/projects/3)
* **Архитектурный Source of Truth:** [teamv39/archon](https://github.com/teamv39/archon)
* **Гайд по онбордингу:** [`docs/guides/portal-onboarding.md`](https://github.com/teamv39/archon/blob/main/docs/guides/portal-onboarding.md)
* **План обучения и задачи:** [`docs/guides/portal-learning-plan.md`](https://github.com/teamv39/archon/blob/main/docs/guides/portal-learning-plan.md)

---

## Принцип разработки: Mock-First

Команда портала разрабатывает интерфейс автономно от инженерного ядра платформы (`archon-core-service`):
1. BFF предоставляет Mock API сервер с реалистичными JSON-фикстурами каталога и паспорта сервисов.
2. Фронтенд верстается и тестируется на моках.
3. Переключение на боевой API ядра произойдет через проксирование BFF без изменения компонентов интерфейса.

---

## Git Workflow

* Ветки: `feature/<task-id>-kebab` от `main`.
* Коммиты: `ARCH-XX: Описание` (в соответствии с номерами тикетов в проектном трекере).
* Пулл-реквесты: открываются в `main`, первичное код-ревью проводит Tech Lead (@dusk190).

---

## Публикация Docker-образов

При мерже в ветку `dev` или при создании релизного тега (`v*.*.*`) GitHub Actions автоматически собирает и публикует Docker-образы фронтенда (SPA) и бэкенда (BFF) в GitHub Container Registry.

**Адреса опубликованных образов:**
- Frontend (SPA): `ghcr.io/teamv39/archon-portal/frontend`
- Backend (BFF): `ghcr.io/teamv39/archon-portal/bff`

**Логика тегов:**
- `dev` — актуальная сборка из ветки `dev` (обновляется при каждом пуше).
- `sha-<hash>` — привязка к конкретному коммиту.
- `1.0.0`, `1.0` (semver) — создаются автоматически при пуше тега.

**Как скачать образы локально:**
* docker pull ghcr.io/teamv39/archon-portal/frontend:dev
* docker pull ghcr.io/teamv39/archon-portal/bff:dev

---

## Запуск Staging-стека (Демо)

Для демонстрации портала вместе с инфраструктурой ядра (PostgreSQL, Redis, Qdrant) используется отдельный compose-файл.

**Требования:** Docker и Docker Compose.

**Запуск одной командой:**
* docker compose -f docker-compose.staging.yml up --build

**Что происходит при запуске:**
1. Собирается база данных PostgreSQL с расширением Apache AGE (для работы с графами).
2. При первом старте автоматически применяется скрипт `seed_sample_graph.sql`, который наполняет базу тестовыми данными (6 сервисов, 5 контрактов, зависимости и архитектурные дефекты).
3. Поднимаются Redis и Qdrant.
4. Запускается портал: BFF на 5000 порту и Frontend (Nginx) на 8080.
*(Примечание: так как API ядра `archon-core-service` находится в разработке, BFF пока работает в режиме `MOCK_MODE=true`).*

**Доступные сервисы:**
* **Портал:** `http://localhost:8080`
* **BFF (напрямую):** `http://localhost:5000`
* **Qdrant UI:** `http://localhost:6333/dashboard`

**Остановка стека:**
* docker compose -f docker-compose.staging.yml down


## Git Workflow и правила ветвления

В проекте используется схема Git Flow:
- **`main`** — стабильная ветка. Обновляется только мержем из `dev` по решению лида.
- **`dev`** — основная рабочая ветка для разработки. Все PR создаются сюда.
- **`feature/<id>-kebab`** — ветки для новых задач. Создаются от `dev`.

**Правила работы:**
1. Прямые коммиты в `main` и `dev` запрещены (защищено Rulesets).
2. Любое изменение оформляется через Pull Request в `dev`.
3. Формат сообщений коммитов: `ARCH-123: что сделано`.
4. Ветка должна быть актуальной перед мержем.
5. После мержа PR feature-ветка удаляется автоматически.

## Лицензия

Проект распространяется под лицензией [Apache License 2.0](LICENSE).
