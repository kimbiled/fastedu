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
    84 × waiting for element to be visible, enabled and stable
       - element is not visible
     - retrying click action
       - waiting 500ms

```

# Page snapshot

```yaml
- generic [active] [ref=e1]:
  - banner [ref=e2]:
    - generic [ref=e3]:
      - link "FAST EDUCATION" [ref=e4]:
        - /url: "#top"
      - button "Закрыть" [expanded] [ref=e6]
    - generic [ref=e11]:
      - link "О школе" [ref=e12]:
        - /url: "#about"
        - text: О школе
        - generic [aria-hidden] [ref=e13]: →
      - link "Направления" [ref=e14]:
        - /url: "#directions"
        - text: Направления
        - generic [aria-hidden] [ref=e15]: →
      - link "Диагностика" [ref=e16]:
        - /url: "#diagnostic"
        - text: Диагностика
        - generic [aria-hidden] [ref=e17]: →
      - link "Программы и цены" [ref=e18]:
        - /url: "#plans"
        - text: Программы и цены
        - generic [aria-hidden] [ref=e19]: →
      - link "Преподаватели" [ref=e20]:
        - /url: "#teachers"
        - text: Преподаватели
        - generic [aria-hidden] [ref=e21]: →
      - link "FAQ" [ref=e22]:
        - /url: "#faq"
        - text: FAQ
        - generic [aria-hidden] [ref=e23]: →
      - link "Пройти диагностику" [ref=e25]:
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
          - link "Посмотреть программы" [ref=e37]:
            - /url: "#plans"
        - link "Бесплатно Пройти диагностику" [ref=e40]:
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
    - generic [ref=e131]:
      - generic [ref=e132]: О школе
      - generic [ref=e135]:
        - generic [ref=e136]:
          - heading "Не просто онлайн-уроки, а понятный путь к вашей цели" [level=2] [ref=e137]
          - generic [ref=e138]:
            - paragraph [ref=e139]: FAST EDUCATION — онлайн-школа подготовки к IELTS, SAT и повышения общего уровня английского языка.
            - paragraph [ref=e140]: "Перед началом обучения мы проводим бесплатную диагностику. Она помогает определить стартовый уровень ученика, найти основные пробелы и выбрать подходящий формат: Standard или Intensive."
            - paragraph [ref=e141]: В наших группах занимается не более 6 учеников. Благодаря этому преподаватель может работать с каждым, проверять задания, разбирать ошибки и отслеживать прогресс.
        - list [ref=e143]:
          - listitem [ref=e144]:
            - generic [ref=e145]: Только онлайн
          - listitem [ref=e147]:
            - generic [ref=e148]: До 6 учеников в группе
          - listitem [ref=e150]:
            - generic [ref=e151]: Программа под уровень и цель
          - listitem [ref=e153]:
            - generic [ref=e154]: Регулярная обратная связь
          - listitem [ref=e156]:
            - generic [ref=e157]: Практика на каждом занятии
    - generic [ref=e160]:
      - generic [ref=e161]: Направления
      - generic [ref=e163]:
        - heading "Выберите свою цель" [level=2] [ref=e164]
        - generic [ref=e165]:
          - article [ref=e166]:
            - generic [ref=e167]:
              - generic [ref=e168]:
                - generic [ref=e169]: IELTS
                - generic [ref=e170]: "01"
              - generic [ref=e171]:
                - paragraph [ref=e172]: Системная подготовка по основным разделам экзамена.
                - list [ref=e173]:
                  - listitem [ref=e174]: Listening
                  - listitem [ref=e175]: Reading
                  - listitem [ref=e176]: Writing
                  - listitem [ref=e177]: Speaking
              - button "Подробнее об IELTS" [ref=e179]
          - article [ref=e182]:
            - generic [ref=e183]:
              - generic [ref=e184]:
                - generic [ref=e185]: SAT
                - generic [ref=e186]: "02"
              - generic [ref=e187]:
                - paragraph [ref=e188]: Последовательное изучение необходимых тем и регулярная практика.
                - list [ref=e189]:
                  - listitem [ref=e190]: Разбор заданий
                  - listitem [ref=e191]: Устранение пробелов
                  - listitem [ref=e192]: Скорость решения
                  - listitem [ref=e193]: Работа над ошибками
              - button "Подробнее о SAT" [ref=e195]
          - article [ref=e198]:
            - generic [ref=e199]:
              - generic [ref=e200]:
                - generic [ref=e201]: General English
                - generic [ref=e202]: "03"
              - generic [ref=e203]:
                - paragraph [ref=e204]: Курс для повышения общего уровня английского и развития уверенной речи.
                - list [ref=e205]:
                  - listitem [ref=e206]: Разговорная речь
                  - listitem [ref=e207]: Грамматика
                  - listitem [ref=e208]: Словарный запас
                  - listitem [ref=e209]: Понимание на слух
                  - listitem [ref=e210]: Чтение и письмо
              - button "Подробнее об English" [ref=e212]
    - generic [ref=e216]:
      - generic [ref=e217]: Почему мы
      - generic [ref=e219]:
        - generic [ref=e220]:
          - generic [ref=e221]:
            - heading "Максимум 6 учеников в группе" [level=2] [ref=e222]
            - paragraph [ref=e223]: Мы сознательно ограничили количество учеников. В большой онлайн-группе преподаватель физически не успевает полноценно работать с каждым.
            - paragraph [ref=e224]: "В группе до 6 человек ученик получает:"
          - generic [ref=e225]:
            - generic [ref=e226]:
              - generic [ref=e227]: "01"
              - generic [ref=e229]: больше внимания преподавателя
            - generic [ref=e230]:
              - generic [ref=e231]: "02"
              - generic [ref=e233]: больше разговорной практики
            - generic [ref=e234]:
              - generic [ref=e235]: "03"
              - generic [ref=e237]: подробный разбор ошибок
            - generic [ref=e238]:
              - generic [ref=e239]: "04"
              - generic [ref=e241]: возможность задавать вопросы
            - generic [ref=e242]:
              - generic [ref=e243]: "05"
              - generic [ref=e245]: регулярную обратную связь
            - generic [ref=e246]:
              - generic [ref=e247]: "06"
              - generic [ref=e249]: контроль выполнения заданий
        - generic [ref=e250]:
          - generic [ref=e251]:
            - heading "Обучение начинается с диагностики" [level=3] [ref=e252]
            - paragraph [ref=e253]: Мы не рекомендуем курс наугад. Сначала определяем стартовую точку, цель и доступный срок, а затем предлагаем подходящий формат.
          - generic [ref=e254]:
            - heading "Standard и Intensive" [level=3] [ref=e255]
            - paragraph [ref=e256]: Standard подходит для последовательной подготовки при достаточном количестве времени. Intensive — тем, у кого экзамен уже скоро и кто готов заниматься чаще.
          - generic [ref=e257]:
            - heading "Полностью онлайн" [level=3] [ref=e258]
            - paragraph [ref=e259]: Занимайтесь из любого города или страны. Потребуются интернет, компьютер или планшет, камера и микрофон.
          - generic [ref=e260]:
            - heading "Практика английского с иностранцем" [level=3] [ref=e261]
            - paragraph [ref=e262]: В General English одно из четырёх еженедельных занятий проходит с иностранным преподавателем. Это помогает привыкнуть к живой речи, улучшить понимание на слух и увереннее говорить.
    - generic [ref=e264]:
      - generic [ref=e265]: Диагностика
      - generic [ref=e267]:
        - generic [ref=e268]:
          - generic [ref=e269]:
            - heading "Не знаете, с чего начать?" [level=2] [ref=e270]
            - paragraph [ref=e271]: "Пройдите бесплатную диагностику перед выбором программы. Мы поможем определить:"
          - list [ref=e272]:
            - listitem [ref=e273]: ваш текущий уровень
            - listitem [ref=e274]: сильные и слабые стороны
            - listitem [ref=e275]: основные пробелы
            - listitem [ref=e276]: подходящий формат обучения
            - listitem [ref=e277]: рекомендуемую интенсивность
            - listitem [ref=e278]: ориентировочный срок подготовки
        - heading "Как проходит диагностика" [level=3] [ref=e279]
        - list [ref=e280]:
          - listitem [ref=e281]:
            - generic [ref=e282]: Шаг 1
            - heading "Оставьте заявку" [level=4] [ref=e286]
            - paragraph [ref=e287]: "Выберите направление: IELTS, SAT или General English. Менеджер свяжется с вами и согласует удобное время."
          - listitem [ref=e288]:
            - generic [ref=e289]: Шаг 2
            - heading "Пройдите тестирование" [level=4] [ref=e293]
            - paragraph [ref=e294]: Содержание диагностики зависит от выбранного направления и может включать письменные задания, тесты и короткую беседу.
          - listitem [ref=e295]:
            - generic [ref=e296]: Шаг 3
            - heading "Получите разбор" [level=4] [ref=e300]
            - paragraph [ref=e301]: Мы объясним ваш текущий уровень, обозначим слабые места и расскажем, над чем необходимо работать.
          - listitem [ref=e302]:
            - generic [ref=e303]: Шаг 4
            - heading "Получите рекомендацию" [level=4] [ref=e307]
            - paragraph [ref=e308]: Подберём подходящую программу — Standard или Intensive — и определим ориентировочный срок обучения.
        - generic [ref=e309]:
          - link "Записаться на диагностику" [ref=e310]:
            - /url: "#lead"
          - paragraph [ref=e313]: Диагностика проводится бесплатно и не обязывает вас приобретать курс.
    - generic [ref=e315]:
      - generic [ref=e316]: Программы
      - generic [ref=e318]:
        - heading "Программы и стоимость" [level=2] [ref=e319]
        - generic [ref=e320]:
          - article [ref=e321]:
            - heading "General English" [level=3] [ref=e323]
            - list [ref=e324]:
              - listitem [ref=e325]: 3 занятия с местным преподавателем
              - listitem [ref=e327]: 1 занятие с иностранным преподавателем
              - listitem [ref=e329]: Онлайн
              - listitem [ref=e331]: Группа до 6 учеников
            - generic [ref=e333]:
              - paragraph [ref=e334]: 4 занятия в неделю
              - paragraph [ref=e335]: 60 минут
            - generic [ref=e336]:
              - paragraph [ref=e337]: 36 000 ₸в месяц
              - link "Записаться" [ref=e338]:
                - /url: "#lead"
          - article [ref=e341]:
            - generic [ref=e342]:
              - heading "IELTS Standard" [level=3] [ref=e343]
              - paragraph [ref=e344]: Standard
            - list [ref=e345]:
              - listitem [ref=e346]: Подготовка по всем разделам IELTS
              - listitem [ref=e348]: Онлайн
              - listitem [ref=e350]: Группа до 6 учеников
              - listitem [ref=e352]: Подходит ученикам, у которых достаточно времени до экзамена и которые хотят заниматься в стабильном темпе.
            - generic [ref=e353]:
              - paragraph [ref=e354]: 3 занятия в неделю
              - paragraph [ref=e355]: 90 минут
            - generic [ref=e356]:
              - paragraph [ref=e357]: 68 000 ₸
              - link "Выбрать Standard" [ref=e358]:
                - /url: "#lead"
          - article [ref=e361]:
            - generic [ref=e362]:
              - heading "IELTS Intensive" [level=3] [ref=e363]
              - paragraph [ref=e364]: Intensive
            - list [ref=e365]:
              - listitem [ref=e366]: Интенсивная подготовка по всем разделам IELTS
              - listitem [ref=e368]: Онлайн
              - listitem [ref=e370]: Группа до 6 учеников
              - listitem [ref=e372]: Подходит ученикам, у которых до экзамена осталось мало времени и которые готовы к высокой учебной нагрузке.
            - generic [ref=e373]:
              - paragraph [ref=e374]: 5 занятий в неделю
              - paragraph [ref=e375]: 90 минут
            - generic [ref=e376]:
              - paragraph [ref=e377]: 85 000 ₸
              - link "Выбрать Intensive" [ref=e378]:
                - /url: "#lead"
          - article [ref=e381]:
            - generic [ref=e382]:
              - heading "SAT Standard" [level=3] [ref=e383]
              - paragraph [ref=e384]: Standard
            - list [ref=e385]:
              - listitem [ref=e386]: Последовательное изучение тем
              - listitem [ref=e388]: Практика экзаменационных заданий
              - listitem [ref=e390]: Онлайн
              - listitem [ref=e392]: Группа до 6 учеников
              - listitem [ref=e394]: Подходит для планомерной подготовки при достаточном количестве времени до экзамена.
            - generic [ref=e395]:
              - paragraph [ref=e396]: 4 занятия в неделю
              - paragraph [ref=e397]: 60 минут
            - generic [ref=e398]:
              - paragraph [ref=e399]: 70 000 ₸
              - link "Выбрать Standard" [ref=e400]:
                - /url: "#lead"
          - article [ref=e403]:
            - generic [ref=e404]:
              - heading "SAT Intensive" [level=3] [ref=e405]
              - paragraph [ref=e406]: Intensive
            - list [ref=e407]:
              - listitem [ref=e408]: Ускоренная подготовка
              - listitem [ref=e410]: Интенсивная практика
              - listitem [ref=e412]: Онлайн
              - listitem [ref=e414]: Группа до 6 учеников
              - listitem [ref=e416]: Подходит ученикам, которым необходимо подготовиться в ограниченный срок.
            - generic [ref=e417]:
              - paragraph [ref=e418]: 6 занятий в неделю
              - paragraph [ref=e419]: 60 минут
            - generic [ref=e420]:
              - paragraph [ref=e421]: 95 000 ₸
              - link "Выбрать Intensive" [ref=e422]:
                - /url: "#lead"
        - generic [ref=e425]:
          - generic [ref=e426]:
            - heading "Не знаете, какой тариф выбрать?" [level=3] [ref=e427]
            - paragraph [ref=e428]: Не ориентируйтесь только на количество занятий. Подходящий формат зависит от вашего уровня, цели и времени до экзамена.
          - link "Получить рекомендацию бесплатно" [ref=e429]:
            - /url: "#lead"
    - generic [ref=e433]:
      - generic [ref=e434]: Темп
      - generic [ref=e436]:
        - heading "Выберите подходящий темп" [level=2] [ref=e437]
        - generic [ref=e438]:
          - generic [ref=e439]:
            - heading "Standard" [level=3] [ref=e441]
            - paragraph [ref=e443]: "Рекомендуем, если:"
            - list [ref=e444]:
              - listitem [ref=e445]: до экзамена ещё достаточно времени
              - listitem [ref=e446]: вам подходит размеренный график
              - listitem [ref=e447]: вы хотите последовательно закрыть пробелы
              - listitem [ref=e448]: можете регулярно выполнять домашние задания
          - generic [ref=e449]:
            - heading "Intensive" [level=3] [ref=e451]
            - paragraph [ref=e453]: "Рекомендуем, если:"
            - list [ref=e454]:
              - listitem [ref=e455]: до экзамена осталось мало времени
              - listitem [ref=e456]: необходимо быстрее повысить результат
              - listitem [ref=e457]: вы готовы заниматься почти каждый день
              - listitem [ref=e458]: можете выделять дополнительное время на самостоятельную подготовку
        - paragraph [ref=e459]: Окончательную рекомендацию преподаватель даст после диагностики.
    - generic [ref=e461]:
      - generic [ref=e462]: Обучение
      - generic [ref=e464]:
        - heading "Как проходит обучение" [level=2] [ref=e465]
        - list [ref=e466]:
          - listitem [ref=e467]:
            - generic [ref=e468]: "01"
            - heading "Бесплатная диагностика" [level=3] [ref=e469]
            - paragraph [ref=e470]: Определяем ваш уровень, цель и слабые места.
          - listitem [ref=e471]:
            - generic [ref=e472]: "02"
            - heading "Подбор программы" [level=3] [ref=e473]
            - paragraph [ref=e474]: Рекомендуем направление, формат и интенсивность обучения.
          - listitem [ref=e475]:
            - generic [ref=e476]: "03"
            - heading "Распределение в группу" [level=3] [ref=e477]
            - paragraph [ref=e478]: Подбираем группу с подходящим уровнем и удобным расписанием.
          - listitem [ref=e479]:
            - generic [ref=e480]: "04"
            - heading "Онлайн-занятия" [level=3] [ref=e481]
            - paragraph [ref=e482]: Вы подключаетесь к занятиям по расписанию и получаете учебные материалы.
          - listitem [ref=e483]:
            - generic [ref=e484]: "05"
            - heading "Домашние задания" [level=3] [ref=e485]
            - paragraph [ref=e486]: Закрепляете пройденные темы и получаете обратную связь от преподавателя.
          - listitem [ref=e487]:
            - generic [ref=e488]: "06"
            - heading "Контроль прогресса" [level=3] [ref=e489]
            - paragraph [ref=e490]: Преподаватель отслеживает результаты и корректирует акценты программы.
    - generic [ref=e492]:
      - generic [ref=e493]: В курсе
      - generic [ref=e496]:
        - heading "Что получает ученик" [level=2] [ref=e497]
        - list [ref=e498]:
          - listitem [ref=e499]: Онлайн-занятия по расписанию
          - listitem [ref=e501]: Учебную программу по своему уровню
          - listitem [ref=e503]: Материалы для подготовки
          - listitem [ref=e505]: Домашние задания
          - listitem [ref=e507]: Проверку и разбор ошибок
          - listitem [ref=e509]: Обратную связь от преподавателя
          - listitem [ref=e511]: Практику в небольшой группе
          - listitem [ref=e513]: Контроль прогресса
          - listitem [ref=e515]: Рекомендации по самостоятельной подготовке
    - generic [ref=e518]:
      - generic [ref=e519]: Преподаватели
      - generic [ref=e521]:
        - generic [ref=e522]:
          - heading "Учитесь у преподавателей, которые умеют объяснять" [level=2] [ref=e523]
          - paragraph [ref=e524]: Наши преподаватели не просто дают задания, а помогают понять материал, разобрать ошибки и применять знания на практике.
        - generic [ref=e525]:
          - article [ref=e526]:
            - generic [ref=e527]:
              - heading "Имя преподавателя" [level=3] [ref=e528]
              - paragraph [ref=e529]: Преподаватель IELTS
            - generic [ref=e530]:
              - generic [ref=e531]:
                - term [ref=e532]: "Опыт преподавания:"
                - definition [ref=e533]: — лет
              - generic [ref=e534]:
                - term [ref=e535]: "IELTS:"
                - definition [ref=e536]: —
              - generic [ref=e537]:
                - term [ref=e538]: "Образование:"
                - definition [ref=e539]: университет, специальность
              - generic [ref=e540]:
                - term [ref=e541]: "Специализация:"
                - definition [ref=e542]: Writing, Speaking
              - generic [ref=e543]:
                - term [ref=e544]: "Языки преподавания:"
                - definition [ref=e545]: русский, английский
            - paragraph [ref=e546]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e547]:
            - generic [ref=e548]:
              - heading "Имя преподавателя" [level=3] [ref=e549]
              - paragraph [ref=e550]: Преподаватель SAT
            - generic [ref=e551]:
              - generic [ref=e552]:
                - term [ref=e553]: "Опыт преподавания:"
                - definition [ref=e554]: — лет
              - generic [ref=e555]:
                - term [ref=e556]: "SAT:"
                - definition [ref=e557]: —
              - generic [ref=e558]:
                - term [ref=e559]: "Образование:"
                - definition [ref=e560]: университет, специальность
              - generic [ref=e561]:
                - term [ref=e562]: "Специализация:"
                - definition [ref=e563]: Math, Reading
              - generic [ref=e564]:
                - term [ref=e565]: "Языки преподавания:"
                - definition [ref=e566]: русский, английский
            - paragraph [ref=e567]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e568]:
            - generic [ref=e569]:
              - heading "Имя преподавателя" [level=3] [ref=e570]
              - paragraph [ref=e571]: Преподаватель General English
            - generic [ref=e572]:
              - generic [ref=e573]:
                - term [ref=e574]: "Опыт преподавания:"
                - definition [ref=e575]: — лет
              - generic [ref=e576]:
                - term [ref=e577]: "Образование:"
                - definition [ref=e578]: университет, специальность
              - generic [ref=e579]:
                - term [ref=e580]: "Специализация:"
                - definition [ref=e581]: разговорная практика, грамматика
              - generic [ref=e582]:
                - term [ref=e583]: "Языки преподавания:"
                - definition [ref=e584]: русский, казахский, английский
            - paragraph [ref=e585]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e586]:
            - generic [ref=e587]:
              - heading "Имя преподавателя" [level=3] [ref=e588]
              - paragraph [ref=e589]: Speaking Teacher
            - generic [ref=e591]:
              - generic [ref=e592]:
                - term [ref=e593]: "Страна:"
                - definition [ref=e594]: —
              - generic [ref=e595]:
                - term [ref=e596]: "Опыт преподавания:"
                - definition [ref=e597]: — лет
              - generic [ref=e598]:
                - term [ref=e599]: "Специализация:"
                - definition [ref=e600]: разговорный английский
              - generic [ref=e601]:
                - term [ref=e602]: "Занятия:"
                - definition [ref=e603]: General English
        - paragraph [ref=e604]: Карточки заполнены демо-данными. Замените их в src/content/site.ts перед публикацией.
        - link "Познакомиться с преподавателями" [ref=e606]:
          - /url: "#lead"
    - generic [ref=e610]:
      - generic [ref=e611]: Кому подойдёт
      - generic [ref=e614]:
        - generic [ref=e615]:
          - heading "Для кого подходят наши курсы" [level=2] [ref=e616]
          - paragraph [ref=e617]: "FAST EDUCATION подойдёт вам, если вы:"
        - list [ref=e618]:
          - listitem [ref=e619]: планируете сдавать IELTS
          - listitem [ref=e621]: готовитесь к поступлению и сдаче SAT
          - listitem [ref=e623]: хотите повысить общий уровень английского
          - listitem [ref=e625]: понимаете грамматику, но боитесь говорить
          - listitem [ref=e627]: самостоятельно занимаетесь, но не видите прогресса
          - listitem [ref=e629]: не знаете, с чего начать подготовку
          - listitem [ref=e631]: ищете небольшую онлайн-группу
          - listitem [ref=e633]: хотите получить понятный план обучения
    - generic [ref=e636]:
      - generic [ref=e637]: FAQ
      - generic [ref=e640]:
        - heading "Частые вопросы" [level=2] [ref=e642]
        - generic [ref=e643]:
          - generic [ref=e644]:
            - heading [level=3] [ref=e645]:
              - button "Занятия проходят онлайн или офлайн?" [expanded] [ref=e646]
            - region "Занятия проходят онлайн или офлайн?" [ref=e650]:
              - paragraph [ref=e651]: Все занятия FAST EDUCATION проходят только онлайн. Вы можете заниматься из любого города или страны.
          - heading [level=3] [ref=e653]:
            - button "Сколько учеников будет в группе?" [ref=e654]
          - heading [level=3] [ref=e659]:
            - button "Можно ли сразу записаться на курс?" [ref=e660]
          - heading [level=3] [ref=e665]:
            - button "Сколько длится обучение?" [ref=e666]
          - heading [level=3] [ref=e671]:
            - button "Как выбрать между Standard и Intensive?" [ref=e672]
          - heading [level=3] [ref=e677]:
            - button "Гарантируете ли вы определённый балл?" [ref=e678]
          - heading [level=3] [ref=e683]:
            - button "Нужно ли покупать учебники?" [ref=e684]
          - heading [level=3] [ref=e689]:
            - button "Можно ли заниматься с телефона?" [ref=e690]
          - heading [level=3] [ref=e695]:
            - button "Есть ли индивидуальные занятия?" [ref=e696]
          - heading [level=3] [ref=e701]:
            - button "Есть ли пробное занятие?" [ref=e702]
          - heading [level=3] [ref=e707]:
            - button "Можно ли поменять программу?" [ref=e708]
          - heading [level=3] [ref=e713]:
            - button "Когда начинаются ближайшие группы?" [ref=e714]
    - generic [ref=e719]:
      - generic [ref=e720]: Первый шаг
      - generic [ref=e722]:
        - heading "Сделайте первый шаг к своей цели" [level=2] [ref=e723]
        - generic [ref=e724]:
          - paragraph [ref=e725]: Не покупайте курс наугад.
          - paragraph [ref=e726]: Пройдите бесплатную диагностику, узнайте свой текущий уровень и получите рекомендацию по формату и ориентировочному сроку обучения.
        - link "Пройти бесплатную диагностику" [ref=e727]:
          - /url: "#lead"
        - generic [ref=e730]:
          - generic [ref=e731]: IELTS • SAT • General English
          - generic [ref=e732]: Онлайн • До 6 учеников в группе
    - generic [ref=e734]:
      - generic [ref=e735]: Заявка
      - generic [ref=e738]:
        - generic [ref=e739]:
          - heading "Запишитесь на бесплатную диагностику" [level=2] [ref=e740]
          - paragraph [ref=e741]: Заполните форму — мы свяжемся с вами и согласуем удобное время.
          - paragraph [ref=e742]: Диагностика бесплатна и не обязывает вас приобретать курс.
        - generic [ref=e743]:
          - generic [ref=e744]:
            - generic [ref=e745]:
              - generic [ref=e746]: Имя *
              - textbox "Имя *" [ref=e747]:
                - /placeholder: Как к вам обращаться
            - generic [ref=e748]:
              - generic [ref=e749]: Номер телефона *
              - textbox "Номер телефона *" [ref=e750]:
                - /placeholder: +7 (___) ___-__-__
            - generic [ref=e751]:
              - generic [ref=e752]: Возраст *
              - textbox "Возраст *" [ref=e753]:
                - /placeholder: Например, 17
            - generic [ref=e754]:
              - generic [ref=e755]: Город *
              - textbox "Город *" [ref=e756]:
                - /placeholder: Откуда вы подключаетесь
          - group "Направление *" [ref=e757]:
            - generic [ref=e759]:
              - generic [ref=e760] [cursor=pointer]:
                - radio "IELTS" [ref=e761]
                - text: IELTS
              - generic [ref=e762] [cursor=pointer]:
                - radio "SAT" [ref=e763]
                - text: SAT
              - generic [ref=e764] [cursor=pointer]:
                - radio "General English" [ref=e765]
                - text: General English
          - generic [ref=e766]:
            - generic [ref=e767]:
              - generic [ref=e768]: Текущий уровень или результат
              - combobox "Текущий уровень или результат" [ref=e769]:
                - option "Не указывать" [selected]
                - option "Не знаю"
                - option "Beginner / A1"
                - option "Elementary / A2"
                - option "Intermediate / B1"
                - option "Upper-Intermediate / B2"
                - option "Advanced / C1"
            - generic [ref=e770]:
              - generic [ref=e771]: Желаемый результат
              - textbox "Желаемый результат" [ref=e772]:
                - /placeholder: Например, IELTS 7.0
            - generic [ref=e773]:
              - generic [ref=e774]: Когда планируете сдавать экзамен
              - combobox "Когда планируете сдавать экзамен" [ref=e775]:
                - option "Не указывать" [selected]
                - option "Ещё не решил"
                - option "В ближайшие 1–2 месяца"
                - option "Через 3–6 месяцев"
                - option "Через полгода и позже"
          - group "Удобный способ связи *" [ref=e776]:
            - generic [ref=e778]:
              - generic [ref=e779] [cursor=pointer]:
                - radio "WhatsApp" [ref=e780]
                - text: WhatsApp
              - generic [ref=e781] [cursor=pointer]:
                - radio "Telegram" [ref=e782]
                - text: Telegram
              - generic [ref=e783] [cursor=pointer]:
                - radio "Звонок" [ref=e784]
                - text: Звонок
          - button "Отправить заявку" [ref=e785]
          - paragraph [ref=e788]: Нажимая кнопку, вы соглашаетесь с политикой конфиденциальности и обработкой персональных данных.
  - contentinfo [ref=e789]:
    - generic [ref=e790]:
      - generic [ref=e791]:
        - generic [ref=e792]:
          - paragraph [ref=e793]: FAST EDUCATION
          - paragraph [ref=e795]: Онлайн-школа подготовки к IELTS, SAT и повышения уровня английского языка.
          - paragraph [ref=e796]: IELTS • SAT • General English
        - navigation "Навигация в подвале" [ref=e797]:
          - list [ref=e798]:
            - listitem [ref=e799]:
              - link "О школе" [ref=e800]:
                - /url: "#about"
            - listitem [ref=e801]:
              - link "Направления" [ref=e802]:
                - /url: "#directions"
            - listitem [ref=e803]:
              - link "Диагностика" [ref=e804]:
                - /url: "#diagnostic"
            - listitem [ref=e805]:
              - link "Программы и цены" [ref=e806]:
                - /url: "#plans"
            - listitem [ref=e807]:
              - link "Преподаватели" [ref=e808]:
                - /url: "#teachers"
            - listitem [ref=e809]:
              - link "FAQ" [ref=e810]:
                - /url: "#faq"
        - generic [ref=e811]:
          - list [ref=e812]:
            - listitem [ref=e813]:
              - link "Instagram @fasteducation" [ref=e814]:
                - /url: "#"
                - generic [ref=e815]: Instagram
                - generic [ref=e816]: "@fasteducation"
            - listitem [ref=e817]:
              - link "WhatsApp +7 (___) ___-__-__" [ref=e818]:
                - /url: "#"
                - generic [ref=e819]: WhatsApp
                - generic [ref=e820]: +7 (___) ___-__-__
            - listitem [ref=e821]:
              - link "Telegram @fasteducation" [ref=e822]:
                - /url: "#"
                - generic [ref=e823]: Telegram
                - generic [ref=e824]: "@fasteducation"
            - listitem [ref=e825]:
              - link "Электронная почта hello@fasteducation.kz" [ref=e826]:
                - /url: "#"
                - generic [ref=e827]: Электронная почта
                - generic [ref=e828]: hello@fasteducation.kz
          - paragraph [ref=e829]: Контакты — заглушки. Подставьте реальные в src/content/site.ts
      - generic [ref=e831]:
        - paragraph [ref=e832]:
          - generic [ref=e833]: ИП «наименование»
          - generic [ref=e834]: "БИН/ИИН: ————————————"
          - generic [ref=e835]: Республика Казахстан
        - paragraph [ref=e836]:
          - link "Политика конфиденциальности" [ref=e837]:
            - /url: "#"
          - link "Публичная оферта" [ref=e838]:
            - /url: "#"
  - alert [ref=e839]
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