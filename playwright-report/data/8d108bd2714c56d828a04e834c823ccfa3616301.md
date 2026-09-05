# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: site.spec.ts >> Навигация и якоря >> якорные ссылки шапки ведут к своим секциям
- Location: tests/site.spec.ts:140:7

# Error details

```
Test timeout of 45000ms exceeded.
```

```
Error: locator.click: Test timeout of 45000ms exceeded.
Call log:
  - waiting for locator('a[href="#about"]').first()
    - locator resolved to <a href="#about" class="u-label flex items-center border-l border-rule px-5 text-muted transition-colors duration-150 hover:bg-ink-2 hover:text-chalk">О школе</a>
  - attempting click action
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
    - waiting 20ms
    2 × waiting for element to be visible, enabled and stable
      - element is not visible
    - retrying click action
      - waiting 100ms
    86 × waiting for element to be visible, enabled and stable
       - element is not visible
     - retrying click action
       - waiting 500ms

```

# Page snapshot

```yaml
- generic [ref=e1]:
  - banner [ref=e2]:
    - generic [ref=e3]:
      - link "FAST EDUCATION" [ref=e4] [cursor=pointer]:
        - /url: "#top"
      - button "Закрыть" [expanded] [active] [ref=e6]
    - generic [ref=e11]:
      - link "О школе" [ref=e12] [cursor=pointer]:
        - /url: "#about"
        - text: О школе
        - generic [aria-hidden] [ref=e13]: →
      - link "Направления" [ref=e14] [cursor=pointer]:
        - /url: "#directions"
        - text: Направления
        - generic [aria-hidden] [ref=e15]: →
      - link "Диагностика" [ref=e16] [cursor=pointer]:
        - /url: "#diagnostic"
        - text: Диагностика
        - generic [aria-hidden] [ref=e17]: →
      - link "Программы и цены" [ref=e18] [cursor=pointer]:
        - /url: "#plans"
        - text: Программы и цены
        - generic [aria-hidden] [ref=e19]: →
      - link "Преподаватели" [ref=e20] [cursor=pointer]:
        - /url: "#teachers"
        - text: Преподаватели
        - generic [aria-hidden] [ref=e21]: →
      - link "FAQ" [ref=e22] [cursor=pointer]:
        - /url: "#faq"
        - text: FAQ
        - generic [aria-hidden] [ref=e23]: →
      - link "Пройти диагностику" [ref=e25] [cursor=pointer]:
        - /url: "#lead"
  - main [ref=e26]:
    - generic [ref=e28]:
      - generic [ref=e29]:
        - heading "IELTS, SAT и английский в группах до 6" [level=1] [ref=e31]:
          - generic [ref=e32]: IELTS, SAT
          - generic [ref=e33]: и английский
          - generic [ref=e34]: в группах до 6
        - generic [ref=e35]:
          - paragraph [ref=e36]: Подготовьтесь к экзамену или повысьте уровень английского по программе, подобранной с учётом вашей цели, знаний и доступного времени.
          - link "Посмотреть программы" [ref=e37] [cursor=pointer]:
            - /url: "#plans"
        - link "Бесплатно Пройти диагностику" [ref=e40] [cursor=pointer]:
          - /url: "#lead"
          - generic [ref=e41]:
            - generic [ref=e42]: Бесплатно
            - generic [ref=e43]: Пройти диагностику
        - generic [ref=e46]:
          - generic [ref=e47]: Мест в группе
          - paragraph [ref=e56]: 6 — максимум, всегда
        - generic [ref=e57]:
          - time [ref=e59]: 17:00
          - generic [ref=e61]:
            - generic [ref=e62]:
              - generic [ref=e63]: ПН
              - generic [ref=e64]: IELTS
            - generic [ref=e65]: Writing
          - generic [ref=e66]:
            - generic [ref=e67]:
              - generic [ref=e68]: СР
              - generic [ref=e69]: IELTS
            - generic [ref=e70]: Listening
          - generic [ref=e71]:
            - generic [ref=e72]:
              - generic [ref=e73]: ПТ
              - generic [ref=e74]: IELTS
            - generic [ref=e75]: Speaking
        - generic [ref=e76]:
          - time [ref=e78]: 18:30
          - generic [ref=e80]:
            - generic [ref=e81]:
              - generic [ref=e82]: ВТ
              - generic [ref=e83]: SAT
            - generic [ref=e84]: Math
          - generic [ref=e86]:
            - generic [ref=e87]:
              - generic [ref=e88]: ЧТ
              - generic [ref=e89]: SAT
            - generic [ref=e90]: Reading
          - generic [ref=e92]:
            - generic [ref=e93]:
              - generic [ref=e94]: СБ
              - generic [ref=e95]: SAT
            - generic [ref=e96]: Практика
        - generic [ref=e98]:
          - time [ref=e100]: 20:00
          - generic [ref=e102]:
            - generic [ref=e103]:
              - generic [ref=e104]: ПН
              - generic [ref=e105]: General
            - generic [ref=e106]: Grammar
          - generic [ref=e108]:
            - generic [ref=e109]:
              - generic [ref=e110]: СР
              - generic [ref=e111]: General
            - generic [ref=e112]: Speaking
          - generic [ref=e113]:
            - generic [ref=e114]:
              - generic [ref=e115]: ПТ
              - generic [ref=e116]: General
            - generic [ref=e117]: Vocabulary
        - generic [ref=e120]:
          - generic [ref=e121]: с иностранным преподавателем
          - generic [ref=e124]: Занятия полностью онлайн
          - generic [ref=e125]: Группы до 6 учеников
          - generic [ref=e126]: Бесплатная диагностика
          - generic [ref=e127]: Standard и Intensive
          - generic [ref=e128]: Speaking с иностранцем
      - paragraph [ref=e129]: Определим ваш текущий уровень, найдём слабые места и составим ориентировочный план обучения.
    - generic [ref=e133]:
      - generic [ref=e134]:
        - heading "Не просто онлайн-уроки, а понятный путь к вашей цели" [level=2] [ref=e135]
        - generic [ref=e136]:
          - paragraph [ref=e137]: FAST EDUCATION — онлайн-школа подготовки к IELTS, SAT и повышения общего уровня английского языка.
          - paragraph [ref=e138]: "Перед началом обучения мы проводим бесплатную диагностику. Она помогает определить стартовый уровень ученика, найти основные пробелы и выбрать подходящий формат: Standard или Intensive."
          - paragraph [ref=e139]: В наших группах занимается не более 6 учеников. Благодаря этому преподаватель может работать с каждым, проверять задания, разбирать ошибки и отслеживать прогресс.
      - list [ref=e141]:
        - listitem [ref=e142]:
          - generic [ref=e143]: Только онлайн
        - listitem [ref=e145]:
          - generic [ref=e146]: До 6 учеников в группе
        - listitem [ref=e148]:
          - generic [ref=e149]: Программа под уровень и цель
        - listitem [ref=e151]:
          - generic [ref=e152]: Регулярная обратная связь
        - listitem [ref=e154]:
          - generic [ref=e155]: Практика на каждом занятии
    - generic [ref=e159]:
      - heading "Выберите свою цель" [level=2] [ref=e160]
      - generic [ref=e161]:
        - article [ref=e162]:
          - generic [ref=e163]:
            - generic [ref=e164]:
              - generic [ref=e165]: IELTS
              - generic [ref=e166]: "01"
            - generic [ref=e167]:
              - paragraph [ref=e168]: Системная подготовка по основным разделам экзамена.
              - list [ref=e169]:
                - listitem [ref=e170]: Listening
                - listitem [ref=e171]: Reading
                - listitem [ref=e172]: Writing
                - listitem [ref=e173]: Speaking
            - button "Подробнее об IELTS" [ref=e175]
        - article [ref=e178]:
          - generic [ref=e179]:
            - generic [ref=e180]:
              - generic [ref=e181]: SAT
              - generic [ref=e182]: "02"
            - generic [ref=e183]:
              - paragraph [ref=e184]: Последовательное изучение необходимых тем и регулярная практика.
              - list [ref=e185]:
                - listitem [ref=e186]: Разбор заданий
                - listitem [ref=e187]: Устранение пробелов
                - listitem [ref=e188]: Скорость решения
                - listitem [ref=e189]: Работа над ошибками
            - button "Подробнее о SAT" [ref=e191]
        - article [ref=e194]:
          - generic [ref=e195]:
            - generic [ref=e196]:
              - generic [ref=e197]: General English
              - generic [ref=e198]: "03"
            - generic [ref=e199]:
              - paragraph [ref=e200]: Курс для повышения общего уровня английского и развития уверенной речи.
              - list [ref=e201]:
                - listitem [ref=e202]: Разговорная речь
                - listitem [ref=e203]: Грамматика
                - listitem [ref=e204]: Словарный запас
                - listitem [ref=e205]: Понимание на слух
                - listitem [ref=e206]: Чтение и письмо
            - button "Подробнее об English" [ref=e208]
    - generic [ref=e213]:
      - generic [ref=e214]:
        - generic [ref=e215]:
          - heading "Максимум 6 учеников в группе" [level=2] [ref=e216]
          - paragraph [ref=e217]: Мы сознательно ограничили количество учеников. В большой онлайн-группе преподаватель физически не успевает полноценно работать с каждым.
          - paragraph [ref=e218]: "В группе до 6 человек ученик получает:"
        - generic [ref=e219]:
          - generic [ref=e220]:
            - generic [ref=e221]: "01"
            - generic [ref=e223]: больше внимания преподавателя
          - generic [ref=e224]:
            - generic [ref=e225]: "02"
            - generic [ref=e227]: больше разговорной практики
          - generic [ref=e228]:
            - generic [ref=e229]: "03"
            - generic [ref=e231]: подробный разбор ошибок
          - generic [ref=e232]:
            - generic [ref=e233]: "04"
            - generic [ref=e235]: возможность задавать вопросы
          - generic [ref=e236]:
            - generic [ref=e237]: "05"
            - generic [ref=e239]: регулярную обратную связь
          - generic [ref=e240]:
            - generic [ref=e241]: "06"
            - generic [ref=e243]: контроль выполнения заданий
      - generic [ref=e244]:
        - generic [ref=e245]:
          - heading "Обучение начинается с диагностики" [level=3] [ref=e246]
          - paragraph [ref=e247]: Мы не рекомендуем курс наугад. Сначала определяем стартовую точку, цель и доступный срок, а затем предлагаем подходящий формат.
        - generic [ref=e248]:
          - heading "Standard и Intensive" [level=3] [ref=e249]
          - paragraph [ref=e250]: Standard подходит для последовательной подготовки при достаточном количестве времени. Intensive — тем, у кого экзамен уже скоро и кто готов заниматься чаще.
        - generic [ref=e251]:
          - heading "Полностью онлайн" [level=3] [ref=e252]
          - paragraph [ref=e253]: Занимайтесь из любого города или страны. Потребуются интернет, компьютер или планшет, камера и микрофон.
        - generic [ref=e254]:
          - heading "Практика английского с иностранцем" [level=3] [ref=e255]
          - paragraph [ref=e256]: В General English одно из четырёх еженедельных занятий проходит с иностранным преподавателем. Это помогает привыкнуть к живой речи, улучшить понимание на слух и увереннее говорить.
    - generic [ref=e259]:
      - generic [ref=e260]:
        - generic [ref=e261]:
          - heading "Не знаете, с чего начать?" [level=2] [ref=e262]
          - paragraph [ref=e263]: "Пройдите бесплатную диагностику перед выбором программы. Мы поможем определить:"
        - list [ref=e264]:
          - listitem [ref=e265]: ваш текущий уровень
          - listitem [ref=e266]: сильные и слабые стороны
          - listitem [ref=e267]: основные пробелы
          - listitem [ref=e268]: подходящий формат обучения
          - listitem [ref=e269]: рекомендуемую интенсивность
          - listitem [ref=e270]: ориентировочный срок подготовки
      - heading "Как проходит диагностика" [level=3] [ref=e271]
      - list [ref=e272]:
        - listitem [ref=e273]:
          - generic [ref=e274]: Шаг 1
          - heading "Оставьте заявку" [level=4] [ref=e278]
          - paragraph [ref=e279]: "Выберите направление: IELTS, SAT или General English. Менеджер свяжется с вами и согласует удобное время."
        - listitem [ref=e280]:
          - generic [ref=e281]: Шаг 2
          - heading "Пройдите тестирование" [level=4] [ref=e285]
          - paragraph [ref=e286]: Содержание диагностики зависит от выбранного направления и может включать письменные задания, тесты и короткую беседу.
        - listitem [ref=e287]:
          - generic [ref=e288]: Шаг 3
          - heading "Получите разбор" [level=4] [ref=e292]
          - paragraph [ref=e293]: Мы объясним ваш текущий уровень, обозначим слабые места и расскажем, над чем необходимо работать.
        - listitem [ref=e294]:
          - generic [ref=e295]: Шаг 4
          - heading "Получите рекомендацию" [level=4] [ref=e299]
          - paragraph [ref=e300]: Подберём подходящую программу — Standard или Intensive — и определим ориентировочный срок обучения.
      - generic [ref=e301]:
        - link "Записаться на диагностику" [ref=e302] [cursor=pointer]:
          - /url: "#lead"
        - paragraph [ref=e305]: Диагностика проводится бесплатно и не обязывает вас приобретать курс.
    - generic [ref=e308]:
      - heading "Программы и стоимость" [level=2] [ref=e309]
      - generic [ref=e310]:
        - article [ref=e311]:
          - heading "General English" [level=3] [ref=e313]
          - list [ref=e314]:
            - listitem [ref=e315]: 3 занятия с местным преподавателем
            - listitem [ref=e317]: 1 занятие с иностранным преподавателем
            - listitem [ref=e319]: Онлайн
            - listitem [ref=e321]: Группа до 6 учеников
          - generic [ref=e323]:
            - paragraph [ref=e324]: 4 занятия в неделю
            - paragraph [ref=e325]: 60 минут
          - generic [ref=e326]:
            - paragraph [ref=e327]: 36 000 ₸в месяц
            - link "Записаться" [ref=e328] [cursor=pointer]:
              - /url: "#lead"
        - article [ref=e331]:
          - generic [ref=e332]:
            - heading "IELTS Standard" [level=3] [ref=e333]
            - paragraph [ref=e334]: Standard
          - list [ref=e335]:
            - listitem [ref=e336]: Подготовка по всем разделам IELTS
            - listitem [ref=e338]: Онлайн
            - listitem [ref=e340]: Группа до 6 учеников
            - listitem [ref=e342]: Подходит ученикам, у которых достаточно времени до экзамена и которые хотят заниматься в стабильном темпе.
          - generic [ref=e343]:
            - paragraph [ref=e344]: 3 занятия в неделю
            - paragraph [ref=e345]: 90 минут
          - generic [ref=e346]:
            - paragraph [ref=e347]: 68 000 ₸
            - link "Выбрать Standard" [ref=e348] [cursor=pointer]:
              - /url: "#lead"
        - article [ref=e351]:
          - generic [ref=e352]:
            - heading "IELTS Intensive" [level=3] [ref=e353]
            - paragraph [ref=e354]: Intensive
          - list [ref=e355]:
            - listitem [ref=e356]: Интенсивная подготовка по всем разделам IELTS
            - listitem [ref=e358]: Онлайн
            - listitem [ref=e360]: Группа до 6 учеников
            - listitem [ref=e362]: Подходит ученикам, у которых до экзамена осталось мало времени и которые готовы к высокой учебной нагрузке.
          - generic [ref=e363]:
            - paragraph [ref=e364]: 5 занятий в неделю
            - paragraph [ref=e365]: 90 минут
          - generic [ref=e366]:
            - paragraph [ref=e367]: 85 000 ₸
            - link "Выбрать Intensive" [ref=e368] [cursor=pointer]:
              - /url: "#lead"
        - article [ref=e371]:
          - generic [ref=e372]:
            - heading "SAT Standard" [level=3] [ref=e373]
            - paragraph [ref=e374]: Standard
          - list [ref=e375]:
            - listitem [ref=e376]: Последовательное изучение тем
            - listitem [ref=e378]: Практика экзаменационных заданий
            - listitem [ref=e380]: Онлайн
            - listitem [ref=e382]: Группа до 6 учеников
            - listitem [ref=e384]: Подходит для планомерной подготовки при достаточном количестве времени до экзамена.
          - generic [ref=e385]:
            - paragraph [ref=e386]: 4 занятия в неделю
            - paragraph [ref=e387]: 60 минут
          - generic [ref=e388]:
            - paragraph [ref=e389]: 70 000 ₸
            - link "Выбрать Standard" [ref=e390] [cursor=pointer]:
              - /url: "#lead"
        - article [ref=e393]:
          - generic [ref=e394]:
            - heading "SAT Intensive" [level=3] [ref=e395]
            - paragraph [ref=e396]: Intensive
          - list [ref=e397]:
            - listitem [ref=e398]: Ускоренная подготовка
            - listitem [ref=e400]: Интенсивная практика
            - listitem [ref=e402]: Онлайн
            - listitem [ref=e404]: Группа до 6 учеников
            - listitem [ref=e406]: Подходит ученикам, которым необходимо подготовиться в ограниченный срок.
          - generic [ref=e407]:
            - paragraph [ref=e408]: 6 занятий в неделю
            - paragraph [ref=e409]: 60 минут
          - generic [ref=e410]:
            - paragraph [ref=e411]: 95 000 ₸
            - link "Выбрать Intensive" [ref=e412] [cursor=pointer]:
              - /url: "#lead"
      - generic [ref=e415]:
        - generic [ref=e416]:
          - heading "Не знаете, какой тариф выбрать?" [level=3] [ref=e417]
          - paragraph [ref=e418]: Не ориентируйтесь только на количество занятий. Подходящий формат зависит от вашего уровня, цели и времени до экзамена.
        - link "Получить рекомендацию бесплатно" [ref=e419] [cursor=pointer]:
          - /url: "#lead"
    - generic [ref=e424]:
      - heading "Выберите подходящий темп" [level=2] [ref=e425]
      - generic [ref=e426]:
        - generic [ref=e427]:
          - heading "Standard" [level=3] [ref=e429]
          - paragraph [ref=e431]: "Рекомендуем, если:"
          - list [ref=e432]:
            - listitem [ref=e433]: до экзамена ещё достаточно времени
            - listitem [ref=e434]: вам подходит размеренный график
            - listitem [ref=e435]: вы хотите последовательно закрыть пробелы
            - listitem [ref=e436]: можете регулярно выполнять домашние задания
        - generic [ref=e437]:
          - heading "Intensive" [level=3] [ref=e439]
          - paragraph [ref=e441]: "Рекомендуем, если:"
          - list [ref=e442]:
            - listitem [ref=e443]: до экзамена осталось мало времени
            - listitem [ref=e444]: необходимо быстрее повысить результат
            - listitem [ref=e445]: вы готовы заниматься почти каждый день
            - listitem [ref=e446]: можете выделять дополнительное время на самостоятельную подготовку
      - paragraph [ref=e447]: Окончательную рекомендацию преподаватель даст после диагностики.
    - generic [ref=e450]:
      - heading "Как проходит обучение" [level=2] [ref=e451]
      - list [ref=e452]:
        - listitem [ref=e453]:
          - generic [ref=e454]: "01"
          - heading "Бесплатная диагностика" [level=3] [ref=e455]
          - paragraph [ref=e456]: Определяем ваш уровень, цель и слабые места.
        - listitem [ref=e457]:
          - generic [ref=e458]: "02"
          - heading "Подбор программы" [level=3] [ref=e459]
          - paragraph [ref=e460]: Рекомендуем направление, формат и интенсивность обучения.
        - listitem [ref=e461]:
          - generic [ref=e462]: "03"
          - heading "Распределение в группу" [level=3] [ref=e463]
          - paragraph [ref=e464]: Подбираем группу с подходящим уровнем и удобным расписанием.
        - listitem [ref=e465]:
          - generic [ref=e466]: "04"
          - heading "Онлайн-занятия" [level=3] [ref=e467]
          - paragraph [ref=e468]: Вы подключаетесь к занятиям по расписанию и получаете учебные материалы.
        - listitem [ref=e469]:
          - generic [ref=e470]: "05"
          - heading "Домашние задания" [level=3] [ref=e471]
          - paragraph [ref=e472]: Закрепляете пройденные темы и получаете обратную связь от преподавателя.
        - listitem [ref=e473]:
          - generic [ref=e474]: "06"
          - heading "Контроль прогресса" [level=3] [ref=e475]
          - paragraph [ref=e476]: Преподаватель отслеживает результаты и корректирует акценты программы.
    - generic [ref=e480]:
      - heading "Что получает ученик" [level=2] [ref=e481]
      - list [ref=e482]:
        - listitem [ref=e483]: Онлайн-занятия по расписанию
        - listitem [ref=e485]: Учебную программу по своему уровню
        - listitem [ref=e487]: Материалы для подготовки
        - listitem [ref=e489]: Домашние задания
        - listitem [ref=e491]: Проверку и разбор ошибок
        - listitem [ref=e493]: Обратную связь от преподавателя
        - listitem [ref=e495]: Практику в небольшой группе
        - listitem [ref=e497]: Контроль прогресса
        - listitem [ref=e499]: Рекомендации по самостоятельной подготовке
    - generic [ref=e503]:
      - generic [ref=e504]:
        - heading "Учитесь у преподавателей, которые умеют объяснять" [level=2] [ref=e505]
        - paragraph [ref=e506]: Наши преподаватели не просто дают задания, а помогают понять материал, разобрать ошибки и применять знания на практике.
      - generic [ref=e507]:
        - article [ref=e508]:
          - generic [ref=e509]:
            - heading "Имя преподавателя" [level=3] [ref=e510]
            - paragraph [ref=e511]: Преподаватель IELTS
          - generic [ref=e512]:
            - generic [ref=e513]:
              - term [ref=e514]: "Опыт преподавания:"
              - definition [ref=e515]: — лет
            - generic [ref=e516]:
              - term [ref=e517]: "IELTS:"
              - definition [ref=e518]: —
            - generic [ref=e519]:
              - term [ref=e520]: "Образование:"
              - definition [ref=e521]: университет, специальность
            - generic [ref=e522]:
              - term [ref=e523]: "Специализация:"
              - definition [ref=e524]: Writing, Speaking
            - generic [ref=e525]:
              - term [ref=e526]: "Языки преподавания:"
              - definition [ref=e527]: русский, английский
          - paragraph [ref=e528]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
        - article [ref=e529]:
          - generic [ref=e530]:
            - heading "Имя преподавателя" [level=3] [ref=e531]
            - paragraph [ref=e532]: Преподаватель SAT
          - generic [ref=e533]:
            - generic [ref=e534]:
              - term [ref=e535]: "Опыт преподавания:"
              - definition [ref=e536]: — лет
            - generic [ref=e537]:
              - term [ref=e538]: "SAT:"
              - definition [ref=e539]: —
            - generic [ref=e540]:
              - term [ref=e541]: "Образование:"
              - definition [ref=e542]: университет, специальность
            - generic [ref=e543]:
              - term [ref=e544]: "Специализация:"
              - definition [ref=e545]: Math, Reading
            - generic [ref=e546]:
              - term [ref=e547]: "Языки преподавания:"
              - definition [ref=e548]: русский, английский
          - paragraph [ref=e549]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
        - article [ref=e550]:
          - generic [ref=e551]:
            - heading "Имя преподавателя" [level=3] [ref=e552]
            - paragraph [ref=e553]: Преподаватель General English
          - generic [ref=e554]:
            - generic [ref=e555]:
              - term [ref=e556]: "Опыт преподавания:"
              - definition [ref=e557]: — лет
            - generic [ref=e558]:
              - term [ref=e559]: "Образование:"
              - definition [ref=e560]: университет, специальность
            - generic [ref=e561]:
              - term [ref=e562]: "Специализация:"
              - definition [ref=e563]: разговорная практика, грамматика
            - generic [ref=e564]:
              - term [ref=e565]: "Языки преподавания:"
              - definition [ref=e566]: русский, казахский, английский
          - paragraph [ref=e567]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
        - article [ref=e568]:
          - generic [ref=e569]:
            - heading "Имя преподавателя" [level=3] [ref=e570]
            - paragraph [ref=e571]: Speaking Teacher
          - generic [ref=e573]:
            - generic [ref=e574]:
              - term [ref=e575]: "Страна:"
              - definition [ref=e576]: —
            - generic [ref=e577]:
              - term [ref=e578]: "Опыт преподавания:"
              - definition [ref=e579]: — лет
            - generic [ref=e580]:
              - term [ref=e581]: "Специализация:"
              - definition [ref=e582]: разговорный английский
            - generic [ref=e583]:
              - term [ref=e584]: "Занятия:"
              - definition [ref=e585]: General English
      - paragraph [ref=e586]: Карточки заполнены демо-данными. Замените их в src/content/site.ts перед публикацией.
      - link "Познакомиться с преподавателями" [ref=e588] [cursor=pointer]:
        - /url: "#lead"
    - generic [ref=e594]:
      - generic [ref=e595]:
        - heading "Для кого подходят наши курсы" [level=2] [ref=e596]
        - paragraph [ref=e597]: "FAST EDUCATION подойдёт вам, если вы:"
      - list [ref=e598]:
        - listitem [ref=e599]: планируете сдавать IELTS
        - listitem [ref=e601]: готовитесь к поступлению и сдаче SAT
        - listitem [ref=e603]: хотите повысить общий уровень английского
        - listitem [ref=e605]: понимаете грамматику, но боитесь говорить
        - listitem [ref=e607]: самостоятельно занимаетесь, но не видите прогресса
        - listitem [ref=e609]: не знаете, с чего начать подготовку
        - listitem [ref=e611]: ищете небольшую онлайн-группу
        - listitem [ref=e613]: хотите получить понятный план обучения
    - generic [ref=e618]:
      - heading "Частые вопросы" [level=2] [ref=e620]
      - generic [ref=e621]:
        - generic [ref=e622]:
          - heading [level=3] [ref=e623]:
            - button "Занятия проходят онлайн или офлайн?" [expanded] [ref=e624]
          - region "Занятия проходят онлайн или офлайн?" [ref=e628]:
            - paragraph [ref=e629]: Все занятия FAST EDUCATION проходят только онлайн. Вы можете заниматься из любого города или страны.
        - heading [level=3] [ref=e631]:
          - button "Сколько учеников будет в группе?" [ref=e632]
        - heading [level=3] [ref=e637]:
          - button "Можно ли сразу записаться на курс?" [ref=e638]
        - heading [level=3] [ref=e643]:
          - button "Сколько длится обучение?" [ref=e644]
        - heading [level=3] [ref=e649]:
          - button "Как выбрать между Standard и Intensive?" [ref=e650]
        - heading [level=3] [ref=e655]:
          - button "Гарантируете ли вы определённый балл?" [ref=e656]
        - heading [level=3] [ref=e661]:
          - button "Нужно ли покупать учебники?" [ref=e662]
        - heading [level=3] [ref=e667]:
          - button "Можно ли заниматься с телефона?" [ref=e668]
        - heading [level=3] [ref=e673]:
          - button "Есть ли индивидуальные занятия?" [ref=e674]
        - heading [level=3] [ref=e679]:
          - button "Есть ли пробное занятие?" [ref=e680]
        - heading [level=3] [ref=e685]:
          - button "Можно ли поменять программу?" [ref=e686]
        - heading [level=3] [ref=e691]:
          - button "Когда начинаются ближайшие группы?" [ref=e692]
    - generic [ref=e698]:
      - heading "Сделайте первый шаг к своей цели" [level=2] [ref=e699]
      - generic [ref=e700]:
        - paragraph [ref=e701]: Не покупайте курс наугад.
        - paragraph [ref=e702]: Пройдите бесплатную диагностику, узнайте свой текущий уровень и получите рекомендацию по формату и ориентировочному сроку обучения.
      - link "Пройти бесплатную диагностику" [ref=e703] [cursor=pointer]:
        - /url: "#lead"
      - generic [ref=e706]:
        - generic [ref=e707]: IELTS • SAT • General English
        - generic [ref=e708]: Онлайн • До 6 учеников в группе
    - generic [ref=e712]:
      - generic [ref=e713]:
        - heading "Запишитесь на бесплатную диагностику" [level=2] [ref=e714]
        - paragraph [ref=e715]: Заполните форму — мы свяжемся с вами и согласуем удобное время.
        - paragraph [ref=e716]: Диагностика бесплатна и не обязывает вас приобретать курс.
      - generic [ref=e717]:
        - generic [ref=e718]:
          - generic [ref=e719]:
            - generic [ref=e720]: Имя *
            - textbox "Имя *" [ref=e721]:
              - /placeholder: Как к вам обращаться
          - generic [ref=e722]:
            - generic [ref=e723]: Номер телефона *
            - textbox "Номер телефона *" [ref=e724]:
              - /placeholder: +7 (___) ___-__-__
          - generic [ref=e725]:
            - generic [ref=e726]: Возраст *
            - textbox "Возраст *" [ref=e727]:
              - /placeholder: Например, 17
          - generic [ref=e728]:
            - generic [ref=e729]: Город *
            - textbox "Город *" [ref=e730]:
              - /placeholder: Откуда вы подключаетесь
        - group "Направление *" [ref=e731]:
          - generic [ref=e733]:
            - generic [ref=e734] [cursor=pointer]:
              - radio "IELTS" [ref=e735]
              - text: IELTS
            - generic [ref=e736] [cursor=pointer]:
              - radio "SAT" [ref=e737]
              - text: SAT
            - generic [ref=e738] [cursor=pointer]:
              - radio "General English" [ref=e739]
              - text: General English
        - generic [ref=e740]:
          - generic [ref=e741]:
            - generic [ref=e742]: Текущий уровень или результат
            - combobox "Текущий уровень или результат" [ref=e743]:
              - option "Не указывать" [selected]
              - option "Не знаю"
              - option "Beginner / A1"
              - option "Elementary / A2"
              - option "Intermediate / B1"
              - option "Upper-Intermediate / B2"
              - option "Advanced / C1"
          - generic [ref=e744]:
            - generic [ref=e745]: Желаемый результат
            - textbox "Желаемый результат" [ref=e746]:
              - /placeholder: Например, IELTS 7.0
          - generic [ref=e747]:
            - generic [ref=e748]: Когда планируете сдавать экзамен
            - combobox "Когда планируете сдавать экзамен" [ref=e749]:
              - option "Не указывать" [selected]
              - option "Ещё не решил"
              - option "В ближайшие 1–2 месяца"
              - option "Через 3–6 месяцев"
              - option "Через полгода и позже"
        - group "Удобный способ связи *" [ref=e750]:
          - generic [ref=e752]:
            - generic [ref=e753] [cursor=pointer]:
              - radio "WhatsApp" [ref=e754]
              - text: WhatsApp
            - generic [ref=e755] [cursor=pointer]:
              - radio "Telegram" [ref=e756]
              - text: Telegram
            - generic [ref=e757] [cursor=pointer]:
              - radio "Звонок" [ref=e758]
              - text: Звонок
        - button "Отправить заявку" [ref=e759]
        - paragraph [ref=e762]: Нажимая кнопку, вы соглашаетесь с политикой конфиденциальности и обработкой персональных данных.
  - contentinfo [ref=e763]:
    - generic [ref=e764]:
      - generic [ref=e765]:
        - generic [ref=e766]:
          - paragraph [ref=e767]: FAST EDUCATION
          - paragraph [ref=e769]: Онлайн-школа подготовки к IELTS, SAT и повышения уровня английского языка.
          - paragraph [ref=e770]: IELTS • SAT • General English
        - navigation "Навигация в подвале" [ref=e771]:
          - list [ref=e772]:
            - listitem [ref=e773]:
              - link "О школе" [ref=e774] [cursor=pointer]:
                - /url: "#about"
            - listitem [ref=e775]:
              - link "Направления" [ref=e776] [cursor=pointer]:
                - /url: "#directions"
            - listitem [ref=e777]:
              - link "Диагностика" [ref=e778] [cursor=pointer]:
                - /url: "#diagnostic"
            - listitem [ref=e779]:
              - link "Программы и цены" [ref=e780] [cursor=pointer]:
                - /url: "#plans"
            - listitem [ref=e781]:
              - link "Преподаватели" [ref=e782] [cursor=pointer]:
                - /url: "#teachers"
            - listitem [ref=e783]:
              - link "FAQ" [ref=e784] [cursor=pointer]:
                - /url: "#faq"
        - generic [ref=e785]:
          - list [ref=e786]:
            - listitem [ref=e787]:
              - link "Instagram @fasteducation" [ref=e788] [cursor=pointer]:
                - /url: "#"
                - generic [ref=e789]: Instagram
                - generic [ref=e790]: "@fasteducation"
            - listitem [ref=e791]:
              - link "WhatsApp +7 (___) ___-__-__" [ref=e792] [cursor=pointer]:
                - /url: "#"
                - generic [ref=e793]: WhatsApp
                - generic [ref=e794]: +7 (___) ___-__-__
            - listitem [ref=e795]:
              - link "Telegram @fasteducation" [ref=e796] [cursor=pointer]:
                - /url: "#"
                - generic [ref=e797]: Telegram
                - generic [ref=e798]: "@fasteducation"
            - listitem [ref=e799]:
              - link "Электронная почта hello@fasteducation.kz" [ref=e800] [cursor=pointer]:
                - /url: "#"
                - generic [ref=e801]: Электронная почта
                - generic [ref=e802]: hello@fasteducation.kz
          - paragraph [ref=e803]: Контакты — заглушки. Подставьте реальные в src/content/site.ts
      - generic [ref=e805]:
        - paragraph [ref=e806]:
          - generic [ref=e807]: ИП «наименование»
          - generic [ref=e808]: "БИН/ИИН: ————————————"
          - generic [ref=e809]: Республика Казахстан
        - paragraph [ref=e810]:
          - link "Политика конфиденциальности" [ref=e811] [cursor=pointer]:
            - /url: "#"
          - link "Публичная оферта" [ref=e812] [cursor=pointer]:
            - /url: "#"
  - alert [ref=e813]
```

# Test source

```ts
  50  |     );
  51  |   });
  52  | 
  53  |   test("ни один элемент не выходит за правый край вьюпорта", async ({ page }) => {
  54  |     await open(page);
  55  |     const strays = await page.evaluate(() => {
  56  |       const limit = document.documentElement.clientWidth + 1;
  57  |       const out: string[] = [];
  58  |       document.querySelectorAll<HTMLElement>("body *").forEach((el) => {
  59  |         const r = el.getBoundingClientRect();
  60  |         if (r.width === 0 || r.height === 0) return;
  61  |         const cs = getComputedStyle(el);
  62  |         if (cs.position === "fixed" || cs.visibility === "hidden") return;
  63  |         if (r.right > limit) {
  64  |           out.push(`${el.tagName}.${el.className?.toString().slice(0, 60)} right=${Math.round(r.right)}`);
  65  |         }
  66  |       });
  67  |       return out.slice(0, 8);
  68  |     });
  69  |     expect(strays, `элементы за краем: ${strays.join(" | ")}`).toHaveLength(0);
  70  |   });
  71  | 
  72  |   test("все 15 секций присутствуют и видимы", async ({ page }) => {
  73  |     await open(page);
  74  |     const required = [
  75  |       "IELTS, SAT",
  76  |       "Не просто онлайн-уроки",
  77  |       "Выберите свою цель",
  78  |       "Максимум 6 учеников в группе",
  79  |       "Не знаете, с чего начать?",
  80  |       "Программы и стоимость",
  81  |       "Выберите подходящий темп",
  82  |       "Как проходит обучение",
  83  |       "Что получает ученик",
  84  |       "Учитесь у преподавателей",
  85  |       "Для кого подходят наши курсы",
  86  |       "Частые вопросы",
  87  |       "Сделайте первый шаг",
  88  |       "Запишитесь на бесплатную диагностику",
  89  |     ];
  90  |     for (const text of required) {
  91  |       await expect(page.getByRole("heading", { name: new RegExp(text) }).first()).toBeVisible();
  92  |     }
  93  |     await expect(page.locator("footer")).toBeVisible();
  94  |   });
  95  | 
  96  |   test("все пять тарифов и цены отображаются точно", async ({ page }) => {
  97  |     await open(page);
  98  |     const prices: [string, string][] = [
  99  |       ["General English", "36 000 ₸"],
  100 |       ["IELTS Standard", "68 000 ₸"],
  101 |       ["IELTS Intensive", "85 000 ₸"],
  102 |       ["SAT Standard", "70 000 ₸"],
  103 |       ["SAT Intensive", "95 000 ₸"],
  104 |     ];
  105 |     for (const [name, price] of prices) {
  106 |       const card = page.locator("article").filter({ has: page.getByRole("heading", { name, exact: true }) });
  107 |       await expect(card).toHaveCount(1);
  108 |       await expect(card.locator("[data-price]")).toContainText(price);
  109 |     }
  110 |   });
  111 | 
  112 |   test("шрифты загрузились — Geologica и Golos Text, а не подмена", async ({ page }) => {
  113 |     await open(page);
  114 |     const loaded = await page.evaluate(() =>
  115 |       Array.from(document.fonts).filter((f) => f.status === "loaded").map((f) => f.family),
  116 |     );
  117 |     expect(loaded.join(" ")).toMatch(/Geologica/);
  118 |     expect(loaded.join(" ")).toMatch(/Golos/);
  119 |     const h1 = await page.getByRole("heading", { level: 1 }).evaluate((el) => getComputedStyle(el).fontFamily);
  120 |     expect(h1).toMatch(/Geologica/);
  121 |   });
  122 | 
  123 |   test("на странице нет визуальных наложений в основных блоках", async ({ page }) => {
  124 |     await open(page);
  125 |     const overlaps = await page.evaluate(() => {
  126 |       const bad: string[] = [];
  127 |       const sections = Array.from(document.querySelectorAll<HTMLElement>("main > section"));
  128 |       for (let i = 0; i < sections.length - 1; i++) {
  129 |         const a = sections[i].getBoundingClientRect();
  130 |         const b = sections[i + 1].getBoundingClientRect();
  131 |         if (b.top < a.bottom - 2) bad.push(`секция ${i} и ${i + 1} перекрываются`);
  132 |       }
  133 |       return bad;
  134 |     });
  135 |     expect(overlaps, overlaps.join(" | ")).toHaveLength(0);
  136 |   });
  137 | });
  138 | 
  139 | test.describe("Навигация и якоря", () => {
  140 |   test("якорные ссылки шапки ведут к своим секциям", async ({ page }, testInfo) => {
  141 |     await open(page);
  142 |     const isDesktop = (page.viewportSize()?.width ?? 0) >= 1024;
  143 |     if (!isDesktop) {
  144 |       await page.getByRole("button", { name: /Меню/ }).click();
  145 |       await expect(page.locator("#mobile-nav")).toBeVisible();
  146 |     }
  147 |     const ids = ["about", "directions", "diagnostic", "plans", "teachers", "faq"];
  148 |     for (const id of ids) {
  149 |       const link = page.locator(`a[href="#${id}"]`).first();
> 150 |       await link.click();
      |                  ^ Error: locator.click: Test timeout of 45000ms exceeded.
  151 |       await scrollSettled(page);
  152 |       const target = page.locator(`#${id}`);
  153 |       await expect(target).toBeVisible();
  154 |       const top = await target.evaluate((el) => el.getBoundingClientRect().top);
  155 |       expect(Math.abs(top), `секция #${id} не доскроллилась (top=${top})`).toBeLessThan(160);
  156 |       if (!isDesktop) {
  157 |         await page.getByRole("button", { name: /Меню/ }).click();
  158 |       }
  159 |     }
  160 |     testInfo.annotations.push({ type: "anchors", description: ids.join(", ") });
  161 |   });
  162 | 
  163 |   test("мобильное меню открывается, закрывается и закрывается по Esc", async ({ page }) => {
  164 |     await open(page);
  165 |     const width = page.viewportSize()?.width ?? 0;
  166 |     test.skip(width >= 1024, "на десктопе бургер-меню скрыто");
  167 | 
  168 |     const burger = page.getByRole("button", { name: /Меню/ });
  169 |     await expect(burger).toHaveAttribute("aria-expanded", "false");
  170 |     await burger.click();
  171 |     await expect(page.locator("#mobile-nav")).toBeVisible();
  172 |     await expect(page.getByRole("button", { name: /Закрыть/ })).toHaveAttribute("aria-expanded", "true");
  173 |     await page.keyboard.press("Escape");
  174 |     await expect(page.locator("#mobile-nav")).toBeHidden();
  175 |   });
  176 | 
  177 |   test("каждая CTA-кнопка ведёт к форме заявки", async ({ page }) => {
  178 |     await open(page);
  179 |     const leadLinks = page.locator('a[href="#lead"]');
  180 |     const count = await leadLinks.count();
  181 |     expect(count).toBeGreaterThanOrEqual(6);
  182 |     await leadLinks.last().click();
  183 |     await scrollSettled(page);
  184 |     await expect(page.locator("#lead")).toBeInViewport();
  185 |   });
  186 | });
  187 | 
  188 | test.describe("Модальные окна направлений", () => {
  189 |   const cases = [
  190 |     { button: /Подробнее об IELTS/, title: "IELTS" },
  191 |     { button: /Подробнее о SAT/, title: "SAT" },
  192 |     { button: /Подробнее об English/, title: "General English" },
  193 |   ];
  194 | 
  195 |   for (const c of cases) {
  196 |     test(`модалка «${c.title}» открывается и закрывается`, async ({ page }) => {
  197 |       await open(page);
  198 |       await page.getByRole("button", { name: c.button }).click();
  199 |       const dialog = page.getByRole("dialog");
  200 |       await expect(dialog).toBeVisible();
  201 |       await expect(dialog.getByRole("heading", { name: c.title, exact: true })).toBeVisible();
  202 | 
  203 |       await page.keyboard.press("Escape");
  204 |       await expect(dialog).toBeHidden();
  205 |     });
  206 |   }
  207 | 
  208 |   test("модалка держит фокус, закрывается по клику на подложку и возвращает фокус", async ({ page }) => {
  209 |     await open(page);
  210 |     const trigger = page.getByRole("button", { name: /Подробнее об IELTS/ });
  211 |     await trigger.click();
  212 |     const dialog = page.getByRole("dialog");
  213 |     await expect(dialog).toBeVisible();
  214 | 
  215 |     // фокус ушёл внутрь окна
  216 |     const inside = await page.evaluate(() => {
  217 |       const d = document.querySelector('[role="dialog"]');
  218 |       return !!(d && document.activeElement && d.contains(document.activeElement));
  219 |     });
  220 |     expect(inside).toBe(true);
  221 | 
  222 |     // Tab не выходит за пределы окна
  223 |     for (let i = 0; i < 12; i++) await page.keyboard.press("Tab");
  224 |     const stillInside = await page.evaluate(() => {
  225 |       const d = document.querySelector('[role="dialog"]');
  226 |       return !!(d && document.activeElement && d.contains(document.activeElement));
  227 |     });
  228 |     expect(stillInside).toBe(true);
  229 | 
  230 |     await page.mouse.click(5, 5);
  231 |     await expect(dialog).toBeHidden();
  232 |     await expect(trigger).toBeFocused();
  233 |   });
  234 | 
  235 |   test("под открытой модалкой страница не прокручивается", async ({ page }) => {
  236 |     await open(page);
  237 |     await page.getByRole("button", { name: /Подробнее о SAT/ }).click();
  238 |     await expect(page.getByRole("dialog")).toBeVisible();
  239 |     const overflow = await page.evaluate(() => getComputedStyle(document.body).overflow);
  240 |     expect(overflow).toBe("hidden");
  241 |   });
  242 | });
  243 | 
  244 | test.describe("FAQ", () => {
  245 |   test("аккордеон раскрывается и схлопывается", async ({ page }) => {
  246 |     await open(page);
  247 |     const q = page.getByRole("button", { name: /Сколько учеников будет в группе/ });
  248 |     await q.scrollIntoViewIfNeeded();
  249 |     await expect(q).toHaveAttribute("aria-expanded", "false");
  250 |     await q.click();
```