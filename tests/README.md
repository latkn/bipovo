# Проверки Бипово

Запускайте команды из корня репозитория после установки зависимостей через `npm ci`.

| Команда | Что проверяет |
| --- | --- |
| `npm run build` | Типы и сборку интерфейса |
| `cargo test --locked --manifest-path src-tauri/Cargo.toml` | Клиент |
| `cargo test --locked --manifest-path server/Cargo.toml` | Сервер деревни |
| `node server/check.mjs` | Обмен между клиентами |
| `node tests/bipovo-client-smoke.mjs` | Собранный интерфейс в браузере |

Для проверок макета сначала выполните `npm run preview:export`. Скрипты сборки и экспорта находятся в [scripts](../scripts). Часть проверок требует Windows и Microsoft Edge.
