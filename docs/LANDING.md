# Лендинг Бипово

Для живой деревни скопируйте landing/landSVG.svg, landing/village.js и src/game/pixi/tabby.js в корень gh-pages. В публикуемом HTML замените ../src/game/pixi/tabby.js на tabby.js. Координаты окон и труб в village.js соответствуют viewBox 400 × 150. При изменении рисунка проверьте совмещение. При прокрутке за пределы сцены движение останавливается. С системным ограничением анимации кот отдыхает, его можно погладить мышью, касанием или с клавиатуры.

https://latkn.github.io/bipovo/ публикуется из gh-pages. В этой ветке index.html и изображения лежат в корне. При переносе из landing/index.html замените ../preview/bipovo.svg на bipovo.svg. Скопируйте из landing четыре снимка 960 × 680 из версии 0.9.17 — bipovo.png (рация и превью ссылки), village.png, chest.png и timer.png. При добавлении новых файлов обновите список в .github/workflows/pages.yml ветки gh-pages.

При открытии страницы браузер запрашивает последний стабильный выпуск GitHub. Для прямой загрузки нужны файлы Bipovo_VERSION_x64-setup.exe, Bipovo_VERSION_aarch64.dmg и Bipovo_VERSION_x64.dmg. Если API недоступен или файла нет, кнопка открывает releases/latest. При публикации новой версии менять HTML не требуется.
