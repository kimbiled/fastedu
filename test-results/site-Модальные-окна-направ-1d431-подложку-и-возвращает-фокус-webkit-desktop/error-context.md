# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: site.spec.ts >> Модальные окна направлений >> модалка держит фокус, закрывается по клику на подложку и возвращает фокус
- Location: tests/site.spec.ts:208:7

# Error details

```
Error: expect(received).toBe(expected) // Object.is equality

Expected: true
Received: false
```

# Page snapshot

```yaml
- generic [ref=e1]:
  - banner [ref=e2]:
    - generic [ref=e3]:
      - link "FAST EDUCATION" [ref=e4]:
        - /url: "#top"
      - navigation "Основная навигация" [ref=e6]:
        - link "О школе" [ref=e7]:
          - /url: "#about"
        - link "Направления" [ref=e8]:
          - /url: "#directions"
        - link "Диагностика" [ref=e9]:
          - /url: "#diagnostic"
        - link "Программы и цены" [ref=e10]:
          - /url: "#plans"
        - link "Преподаватели" [ref=e11]:
          - /url: "#teachers"
        - link "FAQ" [ref=e12]:
          - /url: "#faq"
        - link "Диагностика" [ref=e13]:
          - /url: "#lead"
  - main [ref=e14]:
    - generic [ref=e16]:
      - generic [ref=e17]:
        - generic [ref=e18]:
          - generic [ref=e20]: ПН
          - generic [ref=e21]: ВТ
          - generic [ref=e22]: СР
          - generic [ref=e23]: ЧТ
          - generic [ref=e24]: ПТ
          - generic [ref=e25]: СБ
        - heading "IELTS, SAT и английский в группах до 6" [level=1] [ref=e28]:
          - generic [ref=e29]: IELTS, SAT
          - generic [ref=e30]: и английский
          - generic [ref=e31]: в группах до 6
        - generic [ref=e34]:
          - paragraph [ref=e35]: Подготовьтесь к экзамену или повысьте уровень английского по программе, подобранной с учётом вашей цели, знаний и доступного времени.
          - link "Посмотреть программы" [ref=e36]:
            - /url: "#plans"
        - link "Бесплатно Пройти диагностику" [ref=e39]:
          - /url: "#lead"
          - generic [ref=e40]:
            - generic [ref=e41]: Бесплатно
            - generic [ref=e42]: Пройти диагностику
        - generic [ref=e45]:
          - generic [ref=e46]: Мест в группе
          - paragraph [ref=e55]: 6 — максимум, всегда
        - generic [ref=e56]:
          - time [ref=e58]: 17:00
          - generic [ref=e59]:
            - generic [ref=e60]: IELTS
            - generic [ref=e61]: Writing
          - generic [ref=e63]:
            - generic [ref=e64]: IELTS
            - generic [ref=e65]: Listening
          - generic [ref=e67]:
            - generic [ref=e68]: IELTS
            - generic [ref=e69]: Speaking
        - generic [ref=e71]:
          - time [ref=e73]: 18:30
          - generic [ref=e75]:
            - generic [ref=e76]: SAT
            - generic [ref=e77]: Math
          - generic [ref=e80]:
            - generic [ref=e81]: SAT
            - generic [ref=e82]: Reading
          - generic [ref=e85]:
            - generic [ref=e86]: SAT
            - generic [ref=e87]: Практика
        - generic [ref=e89]:
          - time [ref=e91]: 20:00
          - generic [ref=e92]:
            - generic [ref=e93]: General
            - generic [ref=e94]: Grammar
          - generic [ref=e97]:
            - generic [ref=e98]: General
            - generic [ref=e99]: Speaking
          - generic [ref=e101]:
            - generic [ref=e102]: General
            - generic [ref=e103]: Vocabulary
        - generic [ref=e108]:
          - generic [ref=e109]: с иностранным преподавателем
          - generic [ref=e113]: Занятия полностью онлайн
          - generic [ref=e114]: Группы до 6 учеников
          - generic [ref=e115]: Бесплатная диагностика
          - generic [ref=e116]: Standard и Intensive
          - generic [ref=e117]: Speaking с иностранцем
      - paragraph [ref=e118]: Определим ваш текущий уровень, найдём слабые места и составим ориентировочный план обучения.
    - generic [ref=e120]:
      - generic [ref=e121]: О школе
      - generic [ref=e124]:
        - generic [ref=e125]:
          - heading "Не просто онлайн-уроки, а понятный путь к вашей цели" [level=2] [ref=e126]
          - generic [ref=e127]:
            - paragraph [ref=e128]: FAST EDUCATION — онлайн-школа подготовки к IELTS, SAT и повышения общего уровня английского языка.
            - paragraph [ref=e129]: "Перед началом обучения мы проводим бесплатную диагностику. Она помогает определить стартовый уровень ученика, найти основные пробелы и выбрать подходящий формат: Standard или Intensive."
            - paragraph [ref=e130]: В наших группах занимается не более 6 учеников. Благодаря этому преподаватель может работать с каждым, проверять задания, разбирать ошибки и отслеживать прогресс.
        - list [ref=e132]:
          - listitem [ref=e133]:
            - generic [ref=e134]: Только онлайн
          - listitem [ref=e136]:
            - generic [ref=e137]: До 6 учеников в группе
          - listitem [ref=e139]:
            - generic [ref=e140]: Программа под уровень и цель
          - listitem [ref=e142]:
            - generic [ref=e143]: Регулярная обратная связь
          - listitem [ref=e145]:
            - generic [ref=e146]: Практика на каждом занятии
    - generic [ref=e149]:
      - generic [ref=e150]: Направления
      - generic [ref=e152]:
        - heading "Выберите свою цель" [level=2] [ref=e153]
        - generic [ref=e154]:
          - article [ref=e155]:
            - generic [ref=e156]:
              - generic [ref=e157]:
                - generic [ref=e158]: IELTS
                - generic [ref=e159]: "01"
              - generic [ref=e160]:
                - paragraph [ref=e161]: Системная подготовка по основным разделам экзамена.
                - list [ref=e162]:
                  - listitem [ref=e163]: Listening
                  - listitem [ref=e164]: Reading
                  - listitem [ref=e165]: Writing
                  - listitem [ref=e166]: Speaking
              - button "Подробнее об IELTS" [ref=e168]
          - article [ref=e171]:
            - generic [ref=e172]:
              - generic [ref=e173]:
                - generic [ref=e174]: SAT
                - generic [ref=e175]: "02"
              - generic [ref=e176]:
                - paragraph [ref=e177]: Последовательное изучение необходимых тем и регулярная практика.
                - list [ref=e178]:
                  - listitem [ref=e179]: Разбор заданий
                  - listitem [ref=e180]: Устранение пробелов
                  - listitem [ref=e181]: Скорость решения
                  - listitem [ref=e182]: Работа над ошибками
              - button "Подробнее о SAT" [ref=e184]
          - article [ref=e187]:
            - generic [ref=e188]:
              - generic [ref=e189]:
                - generic [ref=e190]: General English
                - generic [ref=e191]: "03"
              - generic [ref=e192]:
                - paragraph [ref=e193]: Курс для повышения общего уровня английского и развития уверенной речи.
                - list [ref=e194]:
                  - listitem [ref=e195]: Разговорная речь
                  - listitem [ref=e196]: Грамматика
                  - listitem [ref=e197]: Словарный запас
                  - listitem [ref=e198]: Понимание на слух
                  - listitem [ref=e199]: Чтение и письмо
              - button "Подробнее об English" [ref=e201]
        - dialog [ref=e206]:
          - button "Закрыть окно" [ref=e207]
          - generic [ref=e210]:
            - generic [ref=e211]:
              - paragraph [ref=e212]: Международный экзамен
              - heading "IELTS" [level=3] [ref=e213]
            - generic [ref=e214]:
              - paragraph [ref=e215]: Разберём структуру экзамена, типовые задания, критерии оценивания и стратегии выполнения.
              - paragraph [ref=e216]: Особое внимание уделим вашим слабым разделам — их определяет диагностика перед стартом.
              - paragraph [ref=e217]: В программе
              - list [ref=e218]:
                - listitem [ref=e219]: Listening
                - listitem [ref=e220]: Reading
                - listitem [ref=e221]: Writing
                - listitem [ref=e222]: Speaking
              - link "Записаться на диагностику" [ref=e223]:
                - /url: "#lead"
    - generic [ref=e227]:
      - generic [ref=e228]: Почему мы
      - generic [ref=e230]:
        - generic [ref=e231]:
          - generic [ref=e232]:
            - heading "Максимум 6 учеников в группе" [level=2] [ref=e233]
            - paragraph [ref=e234]: Мы сознательно ограничили количество учеников. В большой онлайн-группе преподаватель физически не успевает полноценно работать с каждым.
            - paragraph [ref=e235]: "В группе до 6 человек ученик получает:"
          - generic [ref=e236]:
            - generic [ref=e237]:
              - generic [ref=e238]: "01"
              - generic [ref=e240]: больше внимания преподавателя
            - generic [ref=e241]:
              - generic [ref=e242]: "02"
              - generic [ref=e244]: больше разговорной практики
            - generic [ref=e245]:
              - generic [ref=e246]: "03"
              - generic [ref=e248]: подробный разбор ошибок
            - generic [ref=e249]:
              - generic [ref=e250]: "04"
              - generic [ref=e252]: возможность задавать вопросы
            - generic [ref=e253]:
              - generic [ref=e254]: "05"
              - generic [ref=e256]: регулярную обратную связь
            - generic [ref=e257]:
              - generic [ref=e258]: "06"
              - generic [ref=e260]: контроль выполнения заданий
        - generic [ref=e261]:
          - generic [ref=e262]:
            - heading "Обучение начинается с диагностики" [level=3] [ref=e263]
            - paragraph [ref=e264]: Мы не рекомендуем курс наугад. Сначала определяем стартовую точку, цель и доступный срок, а затем предлагаем подходящий формат.
          - generic [ref=e265]:
            - heading "Standard и Intensive" [level=3] [ref=e266]
            - paragraph [ref=e267]: Standard подходит для последовательной подготовки при достаточном количестве времени. Intensive — тем, у кого экзамен уже скоро и кто готов заниматься чаще.
          - generic [ref=e268]:
            - heading "Полностью онлайн" [level=3] [ref=e269]
            - paragraph [ref=e270]: Занимайтесь из любого города или страны. Потребуются интернет, компьютер или планшет, камера и микрофон.
          - generic [ref=e271]:
            - heading "Практика английского с иностранцем" [level=3] [ref=e272]
            - paragraph [ref=e273]: В General English одно из четырёх еженедельных занятий проходит с иностранным преподавателем. Это помогает привыкнуть к живой речи, улучшить понимание на слух и увереннее говорить.
    - generic [ref=e275]:
      - generic [ref=e276]: Диагностика
      - generic [ref=e278]:
        - generic [ref=e279]:
          - generic [ref=e280]:
            - heading "Не знаете, с чего начать?" [level=2] [ref=e281]
            - paragraph [ref=e282]: "Пройдите бесплатную диагностику перед выбором программы. Мы поможем определить:"
          - list [ref=e283]:
            - listitem [ref=e284]: ваш текущий уровень
            - listitem [ref=e285]: сильные и слабые стороны
            - listitem [ref=e286]: основные пробелы
            - listitem [ref=e287]: подходящий формат обучения
            - listitem [ref=e288]: рекомендуемую интенсивность
            - listitem [ref=e289]: ориентировочный срок подготовки
        - heading "Как проходит диагностика" [level=3] [ref=e290]
        - list [ref=e291]:
          - listitem [ref=e292]:
            - generic [ref=e293]: Шаг 1
            - heading "Оставьте заявку" [level=4] [ref=e297]
            - paragraph [ref=e298]: "Выберите направление: IELTS, SAT или General English. Менеджер свяжется с вами и согласует удобное время."
          - listitem [ref=e299]:
            - generic [ref=e300]: Шаг 2
            - heading "Пройдите тестирование" [level=4] [ref=e304]
            - paragraph [ref=e305]: Содержание диагностики зависит от выбранного направления и может включать письменные задания, тесты и короткую беседу.
          - listitem [ref=e306]:
            - generic [ref=e307]: Шаг 3
            - heading "Получите разбор" [level=4] [ref=e311]
            - paragraph [ref=e312]: Мы объясним ваш текущий уровень, обозначим слабые места и расскажем, над чем необходимо работать.
          - listitem [ref=e313]:
            - generic [ref=e314]: Шаг 4
            - heading "Получите рекомендацию" [level=4] [ref=e318]
            - paragraph [ref=e319]: Подберём подходящую программу — Standard или Intensive — и определим ориентировочный срок обучения.
        - generic [ref=e320]:
          - link "Записаться на диагностику" [ref=e321]:
            - /url: "#lead"
          - paragraph [ref=e324]: Диагностика проводится бесплатно и не обязывает вас приобретать курс.
    - generic [ref=e326]:
      - generic [ref=e327]: Программы
      - generic [ref=e329]:
        - heading "Программы и стоимость" [level=2] [ref=e330]
        - generic [ref=e331]:
          - generic [ref=e332]:
            - generic [ref=e333]: Программа
            - generic [ref=e334]: Что входит
            - generic [ref=e335]: Нагрузка
            - generic [ref=e336]: Стоимость
          - article [ref=e337]:
            - heading "General English" [level=3] [ref=e339]
            - list [ref=e340]:
              - listitem [ref=e341]: 3 занятия с местным преподавателем
              - listitem [ref=e343]: 1 занятие с иностранным преподавателем
              - listitem [ref=e345]: Онлайн
              - listitem [ref=e347]: Группа до 6 учеников
            - generic [ref=e349]:
              - paragraph [ref=e350]: 4 занятия в неделю
              - paragraph [ref=e351]: 60 минут
            - generic [ref=e352]:
              - paragraph [ref=e353]: 36 000 ₸в месяц
              - link "Записаться" [ref=e354]:
                - /url: "#lead"
          - article [ref=e357]:
            - generic [ref=e358]:
              - heading "IELTS Standard" [level=3] [ref=e359]
              - paragraph [ref=e360]: Standard
            - list [ref=e361]:
              - listitem [ref=e362]: Подготовка по всем разделам IELTS
              - listitem [ref=e364]: Онлайн
              - listitem [ref=e366]: Группа до 6 учеников
              - listitem [ref=e368]: Подходит ученикам, у которых достаточно времени до экзамена и которые хотят заниматься в стабильном темпе.
            - generic [ref=e369]:
              - paragraph [ref=e370]: 3 занятия в неделю
              - paragraph [ref=e371]: 90 минут
            - generic [ref=e372]:
              - paragraph [ref=e373]: 68 000 ₸
              - link "Выбрать Standard" [ref=e374]:
                - /url: "#lead"
          - article [ref=e377]:
            - generic [ref=e378]:
              - heading "IELTS Intensive" [level=3] [ref=e379]
              - paragraph [ref=e380]: Intensive
            - list [ref=e381]:
              - listitem [ref=e382]: Интенсивная подготовка по всем разделам IELTS
              - listitem [ref=e384]: Онлайн
              - listitem [ref=e386]: Группа до 6 учеников
              - listitem [ref=e388]: Подходит ученикам, у которых до экзамена осталось мало времени и которые готовы к высокой учебной нагрузке.
            - generic [ref=e389]:
              - paragraph [ref=e390]: 5 занятий в неделю
              - paragraph [ref=e391]: 90 минут
            - generic [ref=e392]:
              - paragraph [ref=e393]: 85 000 ₸
              - link "Выбрать Intensive" [ref=e394]:
                - /url: "#lead"
          - article [ref=e397]:
            - generic [ref=e398]:
              - heading "SAT Standard" [level=3] [ref=e399]
              - paragraph [ref=e400]: Standard
            - list [ref=e401]:
              - listitem [ref=e402]: Последовательное изучение тем
              - listitem [ref=e404]: Практика экзаменационных заданий
              - listitem [ref=e406]: Онлайн
              - listitem [ref=e408]: Группа до 6 учеников
              - listitem [ref=e410]: Подходит для планомерной подготовки при достаточном количестве времени до экзамена.
            - generic [ref=e411]:
              - paragraph [ref=e412]: 4 занятия в неделю
              - paragraph [ref=e413]: 60 минут
            - generic [ref=e414]:
              - paragraph [ref=e415]: 70 000 ₸
              - link "Выбрать Standard" [ref=e416]:
                - /url: "#lead"
          - article [ref=e419]:
            - generic [ref=e420]:
              - heading "SAT Intensive" [level=3] [ref=e421]
              - paragraph [ref=e422]: Intensive
            - list [ref=e423]:
              - listitem [ref=e424]: Ускоренная подготовка
              - listitem [ref=e426]: Интенсивная практика
              - listitem [ref=e428]: Онлайн
              - listitem [ref=e430]: Группа до 6 учеников
              - listitem [ref=e432]: Подходит ученикам, которым необходимо подготовиться в ограниченный срок.
            - generic [ref=e433]:
              - paragraph [ref=e434]: 6 занятий в неделю
              - paragraph [ref=e435]: 60 минут
            - generic [ref=e436]:
              - paragraph [ref=e437]: 95 000 ₸
              - link "Выбрать Intensive" [ref=e438]:
                - /url: "#lead"
        - generic [ref=e441]:
          - generic [ref=e442]:
            - heading "Не знаете, какой тариф выбрать?" [level=3] [ref=e443]
            - paragraph [ref=e444]: Не ориентируйтесь только на количество занятий. Подходящий формат зависит от вашего уровня, цели и времени до экзамена.
          - link "Получить рекомендацию бесплатно" [ref=e445]:
            - /url: "#lead"
    - generic [ref=e449]:
      - generic [ref=e450]: Темп
      - generic [ref=e452]:
        - heading "Выберите подходящий темп" [level=2] [ref=e453]
        - generic [ref=e454]:
          - generic [ref=e455]:
            - heading "Standard" [level=3] [ref=e457]
            - paragraph [ref=e459]: "Рекомендуем, если:"
            - list [ref=e460]:
              - listitem [ref=e461]: до экзамена ещё достаточно времени
              - listitem [ref=e462]: вам подходит размеренный график
              - listitem [ref=e463]: вы хотите последовательно закрыть пробелы
              - listitem [ref=e464]: можете регулярно выполнять домашние задания
          - generic [ref=e465]:
            - heading "Intensive" [level=3] [ref=e467]
            - paragraph [ref=e469]: "Рекомендуем, если:"
            - list [ref=e470]:
              - listitem [ref=e471]: до экзамена осталось мало времени
              - listitem [ref=e472]: необходимо быстрее повысить результат
              - listitem [ref=e473]: вы готовы заниматься почти каждый день
              - listitem [ref=e474]: можете выделять дополнительное время на самостоятельную подготовку
        - paragraph [ref=e475]: Окончательную рекомендацию преподаватель даст после диагностики.
    - generic [ref=e477]:
      - generic [ref=e478]: Обучение
      - generic [ref=e480]:
        - heading "Как проходит обучение" [level=2] [ref=e481]
        - list [ref=e482]:
          - listitem [ref=e483]:
            - generic [ref=e484]: "01"
            - heading "Бесплатная диагностика" [level=3] [ref=e485]
            - paragraph [ref=e486]: Определяем ваш уровень, цель и слабые места.
          - listitem [ref=e487]:
            - generic [ref=e488]: "02"
            - heading "Подбор программы" [level=3] [ref=e489]
            - paragraph [ref=e490]: Рекомендуем направление, формат и интенсивность обучения.
          - listitem [ref=e491]:
            - generic [ref=e492]: "03"
            - heading "Распределение в группу" [level=3] [ref=e493]
            - paragraph [ref=e494]: Подбираем группу с подходящим уровнем и удобным расписанием.
          - listitem [ref=e495]:
            - generic [ref=e496]: "04"
            - heading "Онлайн-занятия" [level=3] [ref=e497]
            - paragraph [ref=e498]: Вы подключаетесь к занятиям по расписанию и получаете учебные материалы.
          - listitem [ref=e499]:
            - generic [ref=e500]: "05"
            - heading "Домашние задания" [level=3] [ref=e501]
            - paragraph [ref=e502]: Закрепляете пройденные темы и получаете обратную связь от преподавателя.
          - listitem [ref=e503]:
            - generic [ref=e504]: "06"
            - heading "Контроль прогресса" [level=3] [ref=e505]
            - paragraph [ref=e506]: Преподаватель отслеживает результаты и корректирует акценты программы.
    - generic [ref=e508]:
      - generic [ref=e509]: В курсе
      - generic [ref=e512]:
        - heading "Что получает ученик" [level=2] [ref=e513]
        - list [ref=e514]:
          - listitem [ref=e515]: Онлайн-занятия по расписанию
          - listitem [ref=e517]: Учебную программу по своему уровню
          - listitem [ref=e519]: Материалы для подготовки
          - listitem [ref=e521]: Домашние задания
          - listitem [ref=e523]: Проверку и разбор ошибок
          - listitem [ref=e525]: Обратную связь от преподавателя
          - listitem [ref=e527]: Практику в небольшой группе
          - listitem [ref=e529]: Контроль прогресса
          - listitem [ref=e531]: Рекомендации по самостоятельной подготовке
    - generic [ref=e534]:
      - generic [ref=e535]: Преподаватели
      - generic [ref=e537]:
        - generic [ref=e538]:
          - heading "Учитесь у преподавателей, которые умеют объяснять" [level=2] [ref=e539]
          - paragraph [ref=e540]: Наши преподаватели не просто дают задания, а помогают понять материал, разобрать ошибки и применять знания на практике.
        - generic [ref=e541]:
          - article [ref=e542]:
            - generic [ref=e543]:
              - heading "Имя преподавателя" [level=3] [ref=e544]
              - paragraph [ref=e545]: Преподаватель IELTS
            - generic [ref=e546]:
              - generic [ref=e547]:
                - term [ref=e548]: "Опыт преподавания:"
                - definition [ref=e549]: — лет
              - generic [ref=e550]:
                - term [ref=e551]: "IELTS:"
                - definition [ref=e552]: —
              - generic [ref=e553]:
                - term [ref=e554]: "Образование:"
                - definition [ref=e555]: университет, специальность
              - generic [ref=e556]:
                - term [ref=e557]: "Специализация:"
                - definition [ref=e558]: Writing, Speaking
              - generic [ref=e559]:
                - term [ref=e560]: "Языки преподавания:"
                - definition [ref=e561]: русский, английский
            - paragraph [ref=e562]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e563]:
            - generic [ref=e564]:
              - heading "Имя преподавателя" [level=3] [ref=e565]
              - paragraph [ref=e566]: Преподаватель SAT
            - generic [ref=e567]:
              - generic [ref=e568]:
                - term [ref=e569]: "Опыт преподавания:"
                - definition [ref=e570]: — лет
              - generic [ref=e571]:
                - term [ref=e572]: "SAT:"
                - definition [ref=e573]: —
              - generic [ref=e574]:
                - term [ref=e575]: "Образование:"
                - definition [ref=e576]: университет, специальность
              - generic [ref=e577]:
                - term [ref=e578]: "Специализация:"
                - definition [ref=e579]: Math, Reading
              - generic [ref=e580]:
                - term [ref=e581]: "Языки преподавания:"
                - definition [ref=e582]: русский, английский
            - paragraph [ref=e583]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e584]:
            - generic [ref=e585]:
              - heading "Имя преподавателя" [level=3] [ref=e586]
              - paragraph [ref=e587]: Преподаватель General English
            - generic [ref=e588]:
              - generic [ref=e589]:
                - term [ref=e590]: "Опыт преподавания:"
                - definition [ref=e591]: — лет
              - generic [ref=e592]:
                - term [ref=e593]: "Образование:"
                - definition [ref=e594]: университет, специальность
              - generic [ref=e595]:
                - term [ref=e596]: "Специализация:"
                - definition [ref=e597]: разговорная практика, грамматика
              - generic [ref=e598]:
                - term [ref=e599]: "Языки преподавания:"
                - definition [ref=e600]: русский, казахский, английский
            - paragraph [ref=e601]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e602]:
            - generic [ref=e603]:
              - heading "Имя преподавателя" [level=3] [ref=e604]
              - paragraph [ref=e605]: Speaking Teacher
            - generic [ref=e607]:
              - generic [ref=e608]:
                - term [ref=e609]: "Страна:"
                - definition [ref=e610]: —
              - generic [ref=e611]:
                - term [ref=e612]: "Опыт преподавания:"
                - definition [ref=e613]: — лет
              - generic [ref=e614]:
                - term [ref=e615]: "Специализация:"
                - definition [ref=e616]: разговорный английский
              - generic [ref=e617]:
                - term [ref=e618]: "Занятия:"
                - definition [ref=e619]: General English
        - paragraph [ref=e620]: Карточки заполнены демо-данными. Замените их в src/content/site.ts перед публикацией.
        - link "Познакомиться с преподавателями" [ref=e622]:
          - /url: "#lead"
    - generic [ref=e626]:
      - generic [ref=e627]: Кому подойдёт
      - generic [ref=e630]:
        - generic [ref=e631]:
          - heading "Для кого подходят наши курсы" [level=2] [ref=e632]
          - paragraph [ref=e633]: "FAST EDUCATION подойдёт вам, если вы:"
        - list [ref=e634]:
          - listitem [ref=e635]: планируете сдавать IELTS
          - listitem [ref=e637]: готовитесь к поступлению и сдаче SAT
          - listitem [ref=e639]: хотите повысить общий уровень английского
          - listitem [ref=e641]: понимаете грамматику, но боитесь говорить
          - listitem [ref=e643]: самостоятельно занимаетесь, но не видите прогресса
          - listitem [ref=e645]: не знаете, с чего начать подготовку
          - listitem [ref=e647]: ищете небольшую онлайн-группу
          - listitem [ref=e649]: хотите получить понятный план обучения
    - generic [ref=e652]:
      - generic [ref=e653]: FAQ
      - generic [ref=e656]:
        - heading "Частые вопросы" [level=2] [ref=e658]
        - generic [ref=e659]:
          - generic [ref=e660]:
            - heading [level=3] [ref=e661]:
              - button "Занятия проходят онлайн или офлайн?" [expanded] [ref=e662]
            - region "Занятия проходят онлайн или офлайн?" [ref=e666]:
              - paragraph [ref=e667]: Все занятия FAST EDUCATION проходят только онлайн. Вы можете заниматься из любого города или страны.
          - heading [level=3] [ref=e669]:
            - button "Сколько учеников будет в группе?" [ref=e670]
          - heading [level=3] [ref=e675]:
            - button "Можно ли сразу записаться на курс?" [ref=e676]
          - heading [level=3] [ref=e681]:
            - button "Сколько длится обучение?" [ref=e682]
          - heading [level=3] [ref=e687]:
            - button "Как выбрать между Standard и Intensive?" [ref=e688]
          - heading [level=3] [ref=e693]:
            - button "Гарантируете ли вы определённый балл?" [ref=e694]
          - heading [level=3] [ref=e699]:
            - button "Нужно ли покупать учебники?" [ref=e700]
          - heading [level=3] [ref=e705]:
            - button "Можно ли заниматься с телефона?" [ref=e706]
          - heading [level=3] [ref=e711]:
            - button "Есть ли индивидуальные занятия?" [ref=e712]
          - heading [level=3] [ref=e717]:
            - button "Есть ли пробное занятие?" [ref=e718]
          - heading [level=3] [ref=e723]:
            - button "Можно ли поменять программу?" [ref=e724]
          - heading [level=3] [ref=e729]:
            - button "Когда начинаются ближайшие группы?" [ref=e730]
    - generic [ref=e735]:
      - generic [ref=e736]: Первый шаг
      - generic [ref=e738]:
        - heading "Сделайте первый шаг к своей цели" [level=2] [ref=e739]
        - generic [ref=e740]:
          - paragraph [ref=e741]: Не покупайте курс наугад.
          - paragraph [ref=e742]: Пройдите бесплатную диагностику, узнайте свой текущий уровень и получите рекомендацию по формату и ориентировочному сроку обучения.
        - link "Пройти бесплатную диагностику" [ref=e743]:
          - /url: "#lead"
        - generic [ref=e746]:
          - generic [ref=e747]: IELTS • SAT • General English
          - generic [ref=e748]: Онлайн • До 6 учеников в группе
    - generic [ref=e750]:
      - generic [ref=e751]: Заявка
      - generic [ref=e754]:
        - generic [ref=e755]:
          - heading "Запишитесь на бесплатную диагностику" [level=2] [ref=e756]
          - paragraph [ref=e757]: Заполните форму — мы свяжемся с вами и согласуем удобное время.
          - paragraph [ref=e758]: Диагностика бесплатна и не обязывает вас приобретать курс.
        - generic [ref=e759]:
          - generic [ref=e760]:
            - generic [ref=e761]:
              - generic [ref=e762]: Имя *
              - textbox "Имя *" [ref=e763]:
                - /placeholder: Как к вам обращаться
            - generic [ref=e764]:
              - generic [ref=e765]: Номер телефона *
              - textbox "Номер телефона *" [ref=e766]:
                - /placeholder: +7 (___) ___-__-__
            - generic [ref=e767]:
              - generic [ref=e768]: Возраст *
              - textbox "Возраст *" [ref=e769]:
                - /placeholder: Например, 17
            - generic [ref=e770]:
              - generic [ref=e771]: Город *
              - textbox "Город *" [active] [ref=e772]:
                - /placeholder: Откуда вы подключаетесь
          - group "Направление *" [ref=e773]:
            - generic [ref=e775]:
              - generic [ref=e776] [cursor=pointer]:
                - radio "IELTS" [ref=e777]
                - text: IELTS
              - generic [ref=e778] [cursor=pointer]:
                - radio "SAT" [ref=e779]
                - text: SAT
              - generic [ref=e780] [cursor=pointer]:
                - radio "General English" [ref=e781]
                - text: General English
          - generic [ref=e782]:
            - generic [ref=e783]:
              - generic [ref=e784]: Текущий уровень или результат
              - combobox "Текущий уровень или результат" [ref=e785]:
                - option "Не указывать" [selected]
                - option "Не знаю"
                - option "Beginner / A1"
                - option "Elementary / A2"
                - option "Intermediate / B1"
                - option "Upper-Intermediate / B2"
                - option "Advanced / C1"
            - generic [ref=e786]:
              - generic [ref=e787]: Желаемый результат
              - textbox "Желаемый результат" [ref=e788]:
                - /placeholder: Например, IELTS 7.0
            - generic [ref=e789]:
              - generic [ref=e790]: Когда планируете сдавать экзамен
              - combobox "Когда планируете сдавать экзамен" [ref=e791]:
                - option "Не указывать" [selected]
                - option "Ещё не решил"
                - option "В ближайшие 1–2 месяца"
                - option "Через 3–6 месяцев"
                - option "Через полгода и позже"
          - group "Удобный способ связи *" [ref=e792]:
            - generic [ref=e794]:
              - generic [ref=e795] [cursor=pointer]:
                - radio "WhatsApp" [ref=e796]
                - text: WhatsApp
              - generic [ref=e797] [cursor=pointer]:
                - radio "Telegram" [ref=e798]
                - text: Telegram
              - generic [ref=e799] [cursor=pointer]:
                - radio "Звонок" [ref=e800]
                - text: Звонок
          - button "Отправить заявку" [ref=e801]
          - paragraph [ref=e804]: Нажимая кнопку, вы соглашаетесь с политикой конфиденциальности и обработкой персональных данных.
  - contentinfo [ref=e805]:
    - generic [ref=e806]:
      - generic [ref=e807]:
        - generic [ref=e808]:
          - paragraph [ref=e809]: FAST EDUCATION
          - paragraph [ref=e811]: Онлайн-школа подготовки к IELTS, SAT и повышения уровня английского языка.
          - paragraph [ref=e812]: IELTS • SAT • General English
        - navigation "Навигация в подвале" [ref=e813]:
          - list [ref=e814]:
            - listitem [ref=e815]:
              - link "О школе" [ref=e816]:
                - /url: "#about"
            - listitem [ref=e817]:
              - link "Направления" [ref=e818]:
                - /url: "#directions"
            - listitem [ref=e819]:
              - link "Диагностика" [ref=e820]:
                - /url: "#diagnostic"
            - listitem [ref=e821]:
              - link "Программы и цены" [ref=e822]:
                - /url: "#plans"
            - listitem [ref=e823]:
              - link "Преподаватели" [ref=e824]:
                - /url: "#teachers"
            - listitem [ref=e825]:
              - link "FAQ" [ref=e826]:
                - /url: "#faq"
        - generic [ref=e827]:
          - list [ref=e828]:
            - listitem [ref=e829]:
              - link "Instagram @fasteducation" [ref=e830]:
                - /url: "#"
                - generic [ref=e831]: Instagram
                - generic [ref=e832]: "@fasteducation"
            - listitem [ref=e833]:
              - link "WhatsApp +7 (___) ___-__-__" [ref=e834]:
                - /url: "#"
                - generic [ref=e835]: WhatsApp
                - generic [ref=e836]: +7 (___) ___-__-__
            - listitem [ref=e837]:
              - link "Telegram @fasteducation" [ref=e838]:
                - /url: "#"
                - generic [ref=e839]: Telegram
                - generic [ref=e840]: "@fasteducation"
            - listitem [ref=e841]:
              - link "Электронная почта hello@fasteducation.kz" [ref=e842]:
                - /url: "#"
                - generic [ref=e843]: Электронная почта
                - generic [ref=e844]: hello@fasteducation.kz
          - paragraph [ref=e845]: Контакты — заглушки. Подставьте реальные в src/content/site.ts
      - generic [ref=e847]:
        - paragraph [ref=e848]:
          - generic [ref=e849]: ИП «наименование»
          - generic [ref=e850]: "БИН/ИИН: ————————————"
          - generic [ref=e851]: Республика Казахстан
        - paragraph [ref=e852]:
          - link "Политика конфиденциальности" [ref=e853]:
            - /url: "#"
          - link "Публичная оферта" [ref=e854]:
            - /url: "#"
  - alert [ref=e855]
```

# Test source

```ts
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
  150 |       await link.click();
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
> 228 |     expect(stillInside).toBe(true);
      |                         ^ Error: expect(received).toBe(expected) // Object.is equality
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
  251 |     await expect(q).toHaveAttribute("aria-expanded", "true");
  252 |     await expect(page.getByText("В каждой группе занимается не более 6 учеников.")).toBeVisible();
  253 |     await q.click();
  254 |     await expect(q).toHaveAttribute("aria-expanded", "false");
  255 |   });
  256 | 
  257 |   test("все 12 вопросов присутствуют", async ({ page }) => {
  258 |     await open(page);
  259 |     const buttons = page.locator('[id^="faq-button-"]');
  260 |     await expect(buttons).toHaveCount(12);
  261 |   });
  262 | });
  263 | 
  264 | test.describe("Форма заявки", () => {
  265 |   test("пустая отправка показывает ошибки и не отправляет", async ({ page }) => {
  266 |     await open(page);
  267 |     await page.locator("#lead").scrollIntoViewIfNeeded();
  268 |     await page.getByRole("button", { name: /Отправить заявку/ }).click();
  269 | 
  270 |     for (const id of ["name", "phone", "age", "city", "direction", "channel"]) {
  271 |       await expect(page.locator(`#${id}-error`), `нет ошибки для поля ${id}`).toBeVisible();
  272 |     }
  273 |     await expect(page.locator("#name")).toHaveAttribute("aria-invalid", "true");
  274 |     await expect(page.locator("#name")).toBeFocused();
  275 |     await expect(page.getByRole("heading", { name: /Заявка успешно отправлена/ })).toHaveCount(0);
  276 |   });
  277 | 
  278 |   test("частичный ввод даёт точечные ошибки", async ({ page }) => {
  279 |     await open(page);
  280 |     await page.locator("#lead").scrollIntoViewIfNeeded();
  281 |     await page.locator("#name").fill("А");
  282 |     await page.locator("#phone").fill("123");
  283 |     await page.locator("#age").fill("500");
  284 |     await page.getByRole("button", { name: /Отправить заявку/ }).click();
  285 | 
  286 |     await expect(page.locator("#name-error")).toContainText(/минимум 2 символа/);
  287 |     await expect(page.locator("#phone-error")).toContainText(/10 цифр/);
  288 |     await expect(page.locator("#age-error")).toContainText(/от 7 до 99/);
  289 | 
  290 |     // Ошибка уходит по мере исправления
  291 |     await page.locator("#name").fill("Айсулу");
  292 |     await expect(page.locator("#name-error")).toHaveCount(0);
  293 |   });
  294 | 
  295 |   test("корректная заявка доходит до экрана успеха", async ({ page }) => {
  296 |     await open(page);
  297 |     await page.locator("#lead").scrollIntoViewIfNeeded();
  298 |     await page.locator("#name").fill("Айсулу");
  299 |     await page.locator("#phone").fill("+7 701 000 00 00");
  300 |     await page.locator("#age").fill("17");
  301 |     await page.locator("#city").fill("Алматы");
  302 |     await page.getByRole("radio", { name: "IELTS", exact: true }).check();
  303 |     await page.locator("#level").selectOption({ index: 3 });
  304 |     await page.locator("#goal").fill("IELTS 7.0");
  305 |     await page.locator("#timing").selectOption({ index: 2 });
  306 |     await page.getByRole("radio", { name: "WhatsApp" }).check();
  307 | 
  308 |     await page.getByRole("button", { name: /Отправить заявку/ }).click();
  309 |     await expect(page.getByRole("heading", { name: /Заявка успешно отправлена/ })).toBeVisible({ timeout: 15_000 });
  310 |     await expect(page.getByRole("link", { name: /Перейти в Instagram/ })).toBeVisible();
  311 |   });
  312 | 
  313 |   test("форма проходится с клавиатуры", async ({ page }) => {
  314 |     await open(page);
  315 |     await page.locator("#name").focus();
  316 |     await page.keyboard.type("Данияр");
  317 |     await page.keyboard.press("Tab");
  318 |     await page.keyboard.type("87010000000");
  319 |     const phone = await page.locator("#phone").inputValue();
  320 |     expect(phone).toBe("87010000000");
  321 |   });
  322 | });
  323 | 
  324 | test.describe("Состояния hover, focus, active", () => {
  325 |   test("клавиатурный фокус всегда рисует видимое кольцо", async ({ page }) => {
  326 |     await open(page);
  327 |     for (let i = 0; i < 4; i++) {
  328 |       await page.keyboard.press("Tab");
```