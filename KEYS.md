# Ключи внешних сервисов

Ключи задаются переменными окружения сервера. В код и в репозиторий их не кладём. Пока ключей нет, кнопка в игре неактивна.

Обязательно для всех: `PUBLIC_URL` — постоянный адрес игры с https, без косой черты в конце.

| Сервис | Где получить | Переменные | Адрес возврата |
|---|---|---|---|
| Google | https://console.cloud.google.com/apis/credentials, тип «Web application» | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `PUBLIC_URL/auth/google/callback` |
| Яндекс ID | https://oauth.yandex.ru/client/new/id/ | `YANDEX_CLIENT_ID`, `YANDEX_CLIENT_SECRET` | `PUBLIC_URL/auth/yandex/callback` |
| Apple | https://developer.apple.com/account/resources/identifiers, Services ID, нужно участие в Apple Developer Program | `APPLE_CLIENT_ID` (Services ID), `APPLE_TEAM_ID`, `APPLE_KEY_ID`, `APPLE_PRIVATE_KEY` (содержимое .p8) | `PUBLIC_URL/auth/apple/callback` |
| ЮKassa | https://yookassa.ru, сначала тестовый магазин | `YOOKASSA_SHOP_ID`, `YOOKASSA_SECRET_KEY` | уведомления `payment.succeeded` и `payment.canceled` на `PUBLIC_URL/api/pay/hook` |

Проверка на имитации сервисов: `node test/services.test.js`.
