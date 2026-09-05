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
      - button "Меню" [ref=e6]
  - main [ref=e11]:
    - generic [ref=e13]:
      - generic [ref=e14]:
        - heading "IELTS, SAT и английский в группах до 6" [level=1] [ref=e16]:
          - generic [ref=e17]: IELTS, SAT
          - generic [ref=e18]: и английский
          - generic [ref=e19]: в группах до 6
        - generic [ref=e20]:
          - paragraph [ref=e21]: Подготовьтесь к экзамену или повысьте уровень английского по программе, подобранной с учётом вашей цели, знаний и доступного времени.
          - link "Посмотреть программы" [ref=e22]:
            - /url: "#plans"
        - link "Бесплатно Пройти диагностику" [ref=e25]:
          - /url: "#lead"
          - generic [ref=e26]:
            - generic [ref=e27]: Бесплатно
            - generic [ref=e28]: Пройти диагностику
        - generic [ref=e31]:
          - generic [ref=e32]: Мест в группе
          - paragraph [ref=e41]: 6 — максимум, всегда
        - generic [ref=e42]:
          - time [ref=e44]: 17:00
          - generic [ref=e46]:
            - generic [ref=e47]:
              - generic [ref=e48]: ПН
              - generic [ref=e49]: IELTS
            - generic [ref=e50]: Writing
          - generic [ref=e51]:
            - generic [ref=e52]:
              - generic [ref=e53]: СР
              - generic [ref=e54]: IELTS
            - generic [ref=e55]: Listening
          - generic [ref=e56]:
            - generic [ref=e57]:
              - generic [ref=e58]: ПТ
              - generic [ref=e59]: IELTS
            - generic [ref=e60]: Speaking
        - generic [ref=e61]:
          - time [ref=e63]: 18:30
          - generic [ref=e65]:
            - generic [ref=e66]:
              - generic [ref=e67]: ВТ
              - generic [ref=e68]: SAT
            - generic [ref=e69]: Math
          - generic [ref=e71]:
            - generic [ref=e72]:
              - generic [ref=e73]: ЧТ
              - generic [ref=e74]: SAT
            - generic [ref=e75]: Reading
          - generic [ref=e77]:
            - generic [ref=e78]:
              - generic [ref=e79]: СБ
              - generic [ref=e80]: SAT
            - generic [ref=e81]: Практика
        - generic [ref=e83]:
          - time [ref=e85]: 20:00
          - generic [ref=e87]:
            - generic [ref=e88]:
              - generic [ref=e89]: ПН
              - generic [ref=e90]: General
            - generic [ref=e91]: Grammar
          - generic [ref=e93]:
            - generic [ref=e94]:
              - generic [ref=e95]: СР
              - generic [ref=e96]: General
            - generic [ref=e97]: Speaking
          - generic [ref=e98]:
            - generic [ref=e99]:
              - generic [ref=e100]: ПТ
              - generic [ref=e101]: General
            - generic [ref=e102]: Vocabulary
        - generic [ref=e105]:
          - generic [ref=e106]: с иностранным преподавателем
          - generic [ref=e109]: Занятия полностью онлайн
          - generic [ref=e110]: Группы до 6 учеников
          - generic [ref=e111]: Бесплатная диагностика
          - generic [ref=e112]: Standard и Intensive
          - generic [ref=e113]: Speaking с иностранцем
      - paragraph [ref=e114]: Определим ваш текущий уровень, найдём слабые места и составим ориентировочный план обучения.
    - generic [ref=e116]:
      - generic [ref=e117]: О школе
      - generic [ref=e120]:
        - generic [ref=e121]:
          - heading "Не просто онлайн-уроки, а понятный путь к вашей цели" [level=2] [ref=e122]
          - generic [ref=e123]:
            - paragraph [ref=e124]: FAST EDUCATION — онлайн-школа подготовки к IELTS, SAT и повышения общего уровня английского языка.
            - paragraph [ref=e125]: "Перед началом обучения мы проводим бесплатную диагностику. Она помогает определить стартовый уровень ученика, найти основные пробелы и выбрать подходящий формат: Standard или Intensive."
            - paragraph [ref=e126]: В наших группах занимается не более 6 учеников. Благодаря этому преподаватель может работать с каждым, проверять задания, разбирать ошибки и отслеживать прогресс.
        - list [ref=e128]:
          - listitem [ref=e129]:
            - generic [ref=e130]: Только онлайн
          - listitem [ref=e132]:
            - generic [ref=e133]: До 6 учеников в группе
          - listitem [ref=e135]:
            - generic [ref=e136]: Программа под уровень и цель
          - listitem [ref=e138]:
            - generic [ref=e139]: Регулярная обратная связь
          - listitem [ref=e141]:
            - generic [ref=e142]: Практика на каждом занятии
    - generic [ref=e145]:
      - generic [ref=e146]: Направления
      - generic [ref=e148]:
        - heading "Выберите свою цель" [level=2] [ref=e149]
        - generic [ref=e150]:
          - article [ref=e151]:
            - generic [ref=e152]:
              - generic [ref=e153]:
                - generic [ref=e154]: IELTS
                - generic [ref=e155]: "01"
              - generic [ref=e156]:
                - paragraph [ref=e157]: Системная подготовка по основным разделам экзамена.
                - list [ref=e158]:
                  - listitem [ref=e159]: Listening
                  - listitem [ref=e160]: Reading
                  - listitem [ref=e161]: Writing
                  - listitem [ref=e162]: Speaking
              - button "Подробнее об IELTS" [ref=e164]
          - article [ref=e167]:
            - generic [ref=e168]:
              - generic [ref=e169]:
                - generic [ref=e170]: SAT
                - generic [ref=e171]: "02"
              - generic [ref=e172]:
                - paragraph [ref=e173]: Последовательное изучение необходимых тем и регулярная практика.
                - list [ref=e174]:
                  - listitem [ref=e175]: Разбор заданий
                  - listitem [ref=e176]: Устранение пробелов
                  - listitem [ref=e177]: Скорость решения
                  - listitem [ref=e178]: Работа над ошибками
              - button "Подробнее о SAT" [ref=e180]
          - article [ref=e183]:
            - generic [ref=e184]:
              - generic [ref=e185]:
                - generic [ref=e186]: General English
                - generic [ref=e187]: "03"
              - generic [ref=e188]:
                - paragraph [ref=e189]: Курс для повышения общего уровня английского и развития уверенной речи.
                - list [ref=e190]:
                  - listitem [ref=e191]: Разговорная речь
                  - listitem [ref=e192]: Грамматика
                  - listitem [ref=e193]: Словарный запас
                  - listitem [ref=e194]: Понимание на слух
                  - listitem [ref=e195]: Чтение и письмо
              - button "Подробнее об English" [ref=e197]
        - dialog [ref=e202]:
          - button "Закрыть окно" [ref=e203]
          - generic [ref=e206]:
            - generic [ref=e207]:
              - paragraph [ref=e208]: Международный экзамен
              - heading "IELTS" [level=3] [ref=e209]
            - generic [ref=e210]:
              - paragraph [ref=e211]: Разберём структуру экзамена, типовые задания, критерии оценивания и стратегии выполнения.
              - paragraph [ref=e212]: Особое внимание уделим вашим слабым разделам — их определяет диагностика перед стартом.
              - paragraph [ref=e213]: В программе
              - list [ref=e214]:
                - listitem [ref=e215]: Listening
                - listitem [ref=e216]: Reading
                - listitem [ref=e217]: Writing
                - listitem [ref=e218]: Speaking
              - link "Записаться на диагностику" [ref=e219]:
                - /url: "#lead"
    - generic [ref=e223]:
      - generic [ref=e224]: Почему мы
      - generic [ref=e226]:
        - generic [ref=e227]:
          - generic [ref=e228]:
            - heading "Максимум 6 учеников в группе" [level=2] [ref=e229]
            - paragraph [ref=e230]: Мы сознательно ограничили количество учеников. В большой онлайн-группе преподаватель физически не успевает полноценно работать с каждым.
            - paragraph [ref=e231]: "В группе до 6 человек ученик получает:"
          - generic [ref=e232]:
            - generic [ref=e233]:
              - generic [ref=e234]: "01"
              - generic [ref=e236]: больше внимания преподавателя
            - generic [ref=e237]:
              - generic [ref=e238]: "02"
              - generic [ref=e240]: больше разговорной практики
            - generic [ref=e241]:
              - generic [ref=e242]: "03"
              - generic [ref=e244]: подробный разбор ошибок
            - generic [ref=e245]:
              - generic [ref=e246]: "04"
              - generic [ref=e248]: возможность задавать вопросы
            - generic [ref=e249]:
              - generic [ref=e250]: "05"
              - generic [ref=e252]: регулярную обратную связь
            - generic [ref=e253]:
              - generic [ref=e254]: "06"
              - generic [ref=e256]: контроль выполнения заданий
        - generic [ref=e257]:
          - generic [ref=e258]:
            - heading "Обучение начинается с диагностики" [level=3] [ref=e259]
            - paragraph [ref=e260]: Мы не рекомендуем курс наугад. Сначала определяем стартовую точку, цель и доступный срок, а затем предлагаем подходящий формат.
          - generic [ref=e261]:
            - heading "Standard и Intensive" [level=3] [ref=e262]
            - paragraph [ref=e263]: Standard подходит для последовательной подготовки при достаточном количестве времени. Intensive — тем, у кого экзамен уже скоро и кто готов заниматься чаще.
          - generic [ref=e264]:
            - heading "Полностью онлайн" [level=3] [ref=e265]
            - paragraph [ref=e266]: Занимайтесь из любого города или страны. Потребуются интернет, компьютер или планшет, камера и микрофон.
          - generic [ref=e267]:
            - heading "Практика английского с иностранцем" [level=3] [ref=e268]
            - paragraph [ref=e269]: В General English одно из четырёх еженедельных занятий проходит с иностранным преподавателем. Это помогает привыкнуть к живой речи, улучшить понимание на слух и увереннее говорить.
    - generic [ref=e271]:
      - generic [ref=e272]: Диагностика
      - generic [ref=e274]:
        - generic [ref=e275]:
          - generic [ref=e276]:
            - heading "Не знаете, с чего начать?" [level=2] [ref=e277]
            - paragraph [ref=e278]: "Пройдите бесплатную диагностику перед выбором программы. Мы поможем определить:"
          - list [ref=e279]:
            - listitem [ref=e280]: ваш текущий уровень
            - listitem [ref=e281]: сильные и слабые стороны
            - listitem [ref=e282]: основные пробелы
            - listitem [ref=e283]: подходящий формат обучения
            - listitem [ref=e284]: рекомендуемую интенсивность
            - listitem [ref=e285]: ориентировочный срок подготовки
        - heading "Как проходит диагностика" [level=3] [ref=e286]
        - list [ref=e287]:
          - listitem [ref=e288]:
            - generic [ref=e289]: Шаг 1
            - heading "Оставьте заявку" [level=4] [ref=e293]
            - paragraph [ref=e294]: "Выберите направление: IELTS, SAT или General English. Менеджер свяжется с вами и согласует удобное время."
          - listitem [ref=e295]:
            - generic [ref=e296]: Шаг 2
            - heading "Пройдите тестирование" [level=4] [ref=e300]
            - paragraph [ref=e301]: Содержание диагностики зависит от выбранного направления и может включать письменные задания, тесты и короткую беседу.
          - listitem [ref=e302]:
            - generic [ref=e303]: Шаг 3
            - heading "Получите разбор" [level=4] [ref=e307]
            - paragraph [ref=e308]: Мы объясним ваш текущий уровень, обозначим слабые места и расскажем, над чем необходимо работать.
          - listitem [ref=e309]:
            - generic [ref=e310]: Шаг 4
            - heading "Получите рекомендацию" [level=4] [ref=e314]
            - paragraph [ref=e315]: Подберём подходящую программу — Standard или Intensive — и определим ориентировочный срок обучения.
        - generic [ref=e316]:
          - link "Записаться на диагностику" [ref=e317]:
            - /url: "#lead"
          - paragraph [ref=e320]: Диагностика проводится бесплатно и не обязывает вас приобретать курс.
    - generic [ref=e322]:
      - generic [ref=e323]: Программы
      - generic [ref=e325]:
        - heading "Программы и стоимость" [level=2] [ref=e326]
        - generic [ref=e327]:
          - article [ref=e328]:
            - heading "General English" [level=3] [ref=e330]
            - list [ref=e331]:
              - listitem [ref=e332]: 3 занятия с местным преподавателем
              - listitem [ref=e334]: 1 занятие с иностранным преподавателем
              - listitem [ref=e336]: Онлайн
              - listitem [ref=e338]: Группа до 6 учеников
            - generic [ref=e340]:
              - paragraph [ref=e341]: 4 занятия в неделю
              - paragraph [ref=e342]: 60 минут
            - generic [ref=e343]:
              - paragraph [ref=e344]: 36 000 ₸в месяц
              - link "Записаться" [ref=e345]:
                - /url: "#lead"
          - article [ref=e348]:
            - generic [ref=e349]:
              - heading "IELTS Standard" [level=3] [ref=e350]
              - paragraph [ref=e351]: Standard
            - list [ref=e352]:
              - listitem [ref=e353]: Подготовка по всем разделам IELTS
              - listitem [ref=e355]: Онлайн
              - listitem [ref=e357]: Группа до 6 учеников
              - listitem [ref=e359]: Подходит ученикам, у которых достаточно времени до экзамена и которые хотят заниматься в стабильном темпе.
            - generic [ref=e360]:
              - paragraph [ref=e361]: 3 занятия в неделю
              - paragraph [ref=e362]: 90 минут
            - generic [ref=e363]:
              - paragraph [ref=e364]: 68 000 ₸
              - link "Выбрать Standard" [ref=e365]:
                - /url: "#lead"
          - article [ref=e368]:
            - generic [ref=e369]:
              - heading "IELTS Intensive" [level=3] [ref=e370]
              - paragraph [ref=e371]: Intensive
            - list [ref=e372]:
              - listitem [ref=e373]: Интенсивная подготовка по всем разделам IELTS
              - listitem [ref=e375]: Онлайн
              - listitem [ref=e377]: Группа до 6 учеников
              - listitem [ref=e379]: Подходит ученикам, у которых до экзамена осталось мало времени и которые готовы к высокой учебной нагрузке.
            - generic [ref=e380]:
              - paragraph [ref=e381]: 5 занятий в неделю
              - paragraph [ref=e382]: 90 минут
            - generic [ref=e383]:
              - paragraph [ref=e384]: 85 000 ₸
              - link "Выбрать Intensive" [ref=e385]:
                - /url: "#lead"
          - article [ref=e388]:
            - generic [ref=e389]:
              - heading "SAT Standard" [level=3] [ref=e390]
              - paragraph [ref=e391]: Standard
            - list [ref=e392]:
              - listitem [ref=e393]: Последовательное изучение тем
              - listitem [ref=e395]: Практика экзаменационных заданий
              - listitem [ref=e397]: Онлайн
              - listitem [ref=e399]: Группа до 6 учеников
              - listitem [ref=e401]: Подходит для планомерной подготовки при достаточном количестве времени до экзамена.
            - generic [ref=e402]:
              - paragraph [ref=e403]: 4 занятия в неделю
              - paragraph [ref=e404]: 60 минут
            - generic [ref=e405]:
              - paragraph [ref=e406]: 70 000 ₸
              - link "Выбрать Standard" [ref=e407]:
                - /url: "#lead"
          - article [ref=e410]:
            - generic [ref=e411]:
              - heading "SAT Intensive" [level=3] [ref=e412]
              - paragraph [ref=e413]: Intensive
            - list [ref=e414]:
              - listitem [ref=e415]: Ускоренная подготовка
              - listitem [ref=e417]: Интенсивная практика
              - listitem [ref=e419]: Онлайн
              - listitem [ref=e421]: Группа до 6 учеников
              - listitem [ref=e423]: Подходит ученикам, которым необходимо подготовиться в ограниченный срок.
            - generic [ref=e424]:
              - paragraph [ref=e425]: 6 занятий в неделю
              - paragraph [ref=e426]: 60 минут
            - generic [ref=e427]:
              - paragraph [ref=e428]: 95 000 ₸
              - link "Выбрать Intensive" [ref=e429]:
                - /url: "#lead"
        - generic [ref=e432]:
          - generic [ref=e433]:
            - heading "Не знаете, какой тариф выбрать?" [level=3] [ref=e434]
            - paragraph [ref=e435]: Не ориентируйтесь только на количество занятий. Подходящий формат зависит от вашего уровня, цели и времени до экзамена.
          - link "Получить рекомендацию бесплатно" [ref=e436]:
            - /url: "#lead"
    - generic [ref=e440]:
      - generic [ref=e441]: Темп
      - generic [ref=e443]:
        - heading "Выберите подходящий темп" [level=2] [ref=e444]
        - generic [ref=e445]:
          - generic [ref=e446]:
            - heading "Standard" [level=3] [ref=e448]
            - paragraph [ref=e450]: "Рекомендуем, если:"
            - list [ref=e451]:
              - listitem [ref=e452]: до экзамена ещё достаточно времени
              - listitem [ref=e453]: вам подходит размеренный график
              - listitem [ref=e454]: вы хотите последовательно закрыть пробелы
              - listitem [ref=e455]: можете регулярно выполнять домашние задания
          - generic [ref=e456]:
            - heading "Intensive" [level=3] [ref=e458]
            - paragraph [ref=e460]: "Рекомендуем, если:"
            - list [ref=e461]:
              - listitem [ref=e462]: до экзамена осталось мало времени
              - listitem [ref=e463]: необходимо быстрее повысить результат
              - listitem [ref=e464]: вы готовы заниматься почти каждый день
              - listitem [ref=e465]: можете выделять дополнительное время на самостоятельную подготовку
        - paragraph [ref=e466]: Окончательную рекомендацию преподаватель даст после диагностики.
    - generic [ref=e468]:
      - generic [ref=e469]: Обучение
      - generic [ref=e471]:
        - heading "Как проходит обучение" [level=2] [ref=e472]
        - list [ref=e473]:
          - listitem [ref=e474]:
            - generic [ref=e475]: "01"
            - heading "Бесплатная диагностика" [level=3] [ref=e476]
            - paragraph [ref=e477]: Определяем ваш уровень, цель и слабые места.
          - listitem [ref=e478]:
            - generic [ref=e479]: "02"
            - heading "Подбор программы" [level=3] [ref=e480]
            - paragraph [ref=e481]: Рекомендуем направление, формат и интенсивность обучения.
          - listitem [ref=e482]:
            - generic [ref=e483]: "03"
            - heading "Распределение в группу" [level=3] [ref=e484]
            - paragraph [ref=e485]: Подбираем группу с подходящим уровнем и удобным расписанием.
          - listitem [ref=e486]:
            - generic [ref=e487]: "04"
            - heading "Онлайн-занятия" [level=3] [ref=e488]
            - paragraph [ref=e489]: Вы подключаетесь к занятиям по расписанию и получаете учебные материалы.
          - listitem [ref=e490]:
            - generic [ref=e491]: "05"
            - heading "Домашние задания" [level=3] [ref=e492]
            - paragraph [ref=e493]: Закрепляете пройденные темы и получаете обратную связь от преподавателя.
          - listitem [ref=e494]:
            - generic [ref=e495]: "06"
            - heading "Контроль прогресса" [level=3] [ref=e496]
            - paragraph [ref=e497]: Преподаватель отслеживает результаты и корректирует акценты программы.
    - generic [ref=e499]:
      - generic [ref=e500]: В курсе
      - generic [ref=e503]:
        - heading "Что получает ученик" [level=2] [ref=e504]
        - list [ref=e505]:
          - listitem [ref=e506]: Онлайн-занятия по расписанию
          - listitem [ref=e508]: Учебную программу по своему уровню
          - listitem [ref=e510]: Материалы для подготовки
          - listitem [ref=e512]: Домашние задания
          - listitem [ref=e514]: Проверку и разбор ошибок
          - listitem [ref=e516]: Обратную связь от преподавателя
          - listitem [ref=e518]: Практику в небольшой группе
          - listitem [ref=e520]: Контроль прогресса
          - listitem [ref=e522]: Рекомендации по самостоятельной подготовке
    - generic [ref=e525]:
      - generic [ref=e526]: Преподаватели
      - generic [ref=e528]:
        - generic [ref=e529]:
          - heading "Учитесь у преподавателей, которые умеют объяснять" [level=2] [ref=e530]
          - paragraph [ref=e531]: Наши преподаватели не просто дают задания, а помогают понять материал, разобрать ошибки и применять знания на практике.
        - generic [ref=e532]:
          - article [ref=e533]:
            - generic [ref=e534]:
              - heading "Имя преподавателя" [level=3] [ref=e535]
              - paragraph [ref=e536]: Преподаватель IELTS
            - generic [ref=e537]:
              - generic [ref=e538]:
                - term [ref=e539]: "Опыт преподавания:"
                - definition [ref=e540]: — лет
              - generic [ref=e541]:
                - term [ref=e542]: "IELTS:"
                - definition [ref=e543]: —
              - generic [ref=e544]:
                - term [ref=e545]: "Образование:"
                - definition [ref=e546]: университет, специальность
              - generic [ref=e547]:
                - term [ref=e548]: "Специализация:"
                - definition [ref=e549]: Writing, Speaking
              - generic [ref=e550]:
                - term [ref=e551]: "Языки преподавания:"
                - definition [ref=e552]: русский, английский
            - paragraph [ref=e553]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e554]:
            - generic [ref=e555]:
              - heading "Имя преподавателя" [level=3] [ref=e556]
              - paragraph [ref=e557]: Преподаватель SAT
            - generic [ref=e558]:
              - generic [ref=e559]:
                - term [ref=e560]: "Опыт преподавания:"
                - definition [ref=e561]: — лет
              - generic [ref=e562]:
                - term [ref=e563]: "SAT:"
                - definition [ref=e564]: —
              - generic [ref=e565]:
                - term [ref=e566]: "Образование:"
                - definition [ref=e567]: университет, специальность
              - generic [ref=e568]:
                - term [ref=e569]: "Специализация:"
                - definition [ref=e570]: Math, Reading
              - generic [ref=e571]:
                - term [ref=e572]: "Языки преподавания:"
                - definition [ref=e573]: русский, английский
            - paragraph [ref=e574]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e575]:
            - generic [ref=e576]:
              - heading "Имя преподавателя" [level=3] [ref=e577]
              - paragraph [ref=e578]: Преподаватель General English
            - generic [ref=e579]:
              - generic [ref=e580]:
                - term [ref=e581]: "Опыт преподавания:"
                - definition [ref=e582]: — лет
              - generic [ref=e583]:
                - term [ref=e584]: "Образование:"
                - definition [ref=e585]: университет, специальность
              - generic [ref=e586]:
                - term [ref=e587]: "Специализация:"
                - definition [ref=e588]: разговорная практика, грамматика
              - generic [ref=e589]:
                - term [ref=e590]: "Языки преподавания:"
                - definition [ref=e591]: русский, казахский, английский
            - paragraph [ref=e592]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
          - article [ref=e593]:
            - generic [ref=e594]:
              - heading "Имя преподавателя" [level=3] [ref=e595]
              - paragraph [ref=e596]: Speaking Teacher
            - generic [ref=e598]:
              - generic [ref=e599]:
                - term [ref=e600]: "Страна:"
                - definition [ref=e601]: —
              - generic [ref=e602]:
                - term [ref=e603]: "Опыт преподавания:"
                - definition [ref=e604]: — лет
              - generic [ref=e605]:
                - term [ref=e606]: "Специализация:"
                - definition [ref=e607]: разговорный английский
              - generic [ref=e608]:
                - term [ref=e609]: "Занятия:"
                - definition [ref=e610]: General English
        - paragraph [ref=e611]: Карточки заполнены демо-данными. Замените их в src/content/site.ts перед публикацией.
        - link "Познакомиться с преподавателями" [ref=e613]:
          - /url: "#lead"
    - generic [ref=e617]:
      - generic [ref=e618]: Кому подойдёт
      - generic [ref=e621]:
        - generic [ref=e622]:
          - heading "Для кого подходят наши курсы" [level=2] [ref=e623]
          - paragraph [ref=e624]: "FAST EDUCATION подойдёт вам, если вы:"
        - list [ref=e625]:
          - listitem [ref=e626]: планируете сдавать IELTS
          - listitem [ref=e628]: готовитесь к поступлению и сдаче SAT
          - listitem [ref=e630]: хотите повысить общий уровень английского
          - listitem [ref=e632]: понимаете грамматику, но боитесь говорить
          - listitem [ref=e634]: самостоятельно занимаетесь, но не видите прогресса
          - listitem [ref=e636]: не знаете, с чего начать подготовку
          - listitem [ref=e638]: ищете небольшую онлайн-группу
          - listitem [ref=e640]: хотите получить понятный план обучения
    - generic [ref=e643]:
      - generic [ref=e644]: FAQ
      - generic [ref=e647]:
        - heading "Частые вопросы" [level=2] [ref=e649]
        - generic [ref=e650]:
          - generic [ref=e651]:
            - heading [level=3] [ref=e652]:
              - button "Занятия проходят онлайн или офлайн?" [expanded] [ref=e653]
            - region "Занятия проходят онлайн или офлайн?" [ref=e657]:
              - paragraph [ref=e658]: Все занятия FAST EDUCATION проходят только онлайн. Вы можете заниматься из любого города или страны.
          - heading [level=3] [ref=e660]:
            - button "Сколько учеников будет в группе?" [ref=e661]
          - heading [level=3] [ref=e666]:
            - button "Можно ли сразу записаться на курс?" [ref=e667]
          - heading [level=3] [ref=e672]:
            - button "Сколько длится обучение?" [ref=e673]
          - heading [level=3] [ref=e678]:
            - button "Как выбрать между Standard и Intensive?" [ref=e679]
          - heading [level=3] [ref=e684]:
            - button "Гарантируете ли вы определённый балл?" [ref=e685]
          - heading [level=3] [ref=e690]:
            - button "Нужно ли покупать учебники?" [ref=e691]
          - heading [level=3] [ref=e696]:
            - button "Можно ли заниматься с телефона?" [ref=e697]
          - heading [level=3] [ref=e702]:
            - button "Есть ли индивидуальные занятия?" [ref=e703]
          - heading [level=3] [ref=e708]:
            - button "Есть ли пробное занятие?" [ref=e709]
          - heading [level=3] [ref=e714]:
            - button "Можно ли поменять программу?" [ref=e715]
          - heading [level=3] [ref=e720]:
            - button "Когда начинаются ближайшие группы?" [ref=e721]
    - generic [ref=e726]:
      - generic [ref=e727]: Первый шаг
      - generic [ref=e729]:
        - heading "Сделайте первый шаг к своей цели" [level=2] [ref=e730]
        - generic [ref=e731]:
          - paragraph [ref=e732]: Не покупайте курс наугад.
          - paragraph [ref=e733]: Пройдите бесплатную диагностику, узнайте свой текущий уровень и получите рекомендацию по формату и ориентировочному сроку обучения.
        - link "Пройти бесплатную диагностику" [ref=e734]:
          - /url: "#lead"
        - generic [ref=e737]:
          - generic [ref=e738]: IELTS • SAT • General English
          - generic [ref=e739]: Онлайн • До 6 учеников в группе
    - generic [ref=e741]:
      - generic [ref=e742]: Заявка
      - generic [ref=e745]:
        - generic [ref=e746]:
          - heading "Запишитесь на бесплатную диагностику" [level=2] [ref=e747]
          - paragraph [ref=e748]: Заполните форму — мы свяжемся с вами и согласуем удобное время.
          - paragraph [ref=e749]: Диагностика бесплатна и не обязывает вас приобретать курс.
        - generic [ref=e750]:
          - generic [ref=e751]:
            - generic [ref=e752]:
              - generic [ref=e753]: Имя *
              - textbox "Имя *" [ref=e754]:
                - /placeholder: Как к вам обращаться
            - generic [ref=e755]:
              - generic [ref=e756]: Номер телефона *
              - textbox "Номер телефона *" [ref=e757]:
                - /placeholder: +7 (___) ___-__-__
            - generic [ref=e758]:
              - generic [ref=e759]: Возраст *
              - textbox "Возраст *" [ref=e760]:
                - /placeholder: Например, 17
            - generic [ref=e761]:
              - generic [ref=e762]: Город *
              - textbox "Город *" [active] [ref=e763]:
                - /placeholder: Откуда вы подключаетесь
          - group "Направление *" [ref=e764]:
            - generic [ref=e766]:
              - generic [ref=e767] [cursor=pointer]:
                - radio "IELTS" [ref=e768]
                - text: IELTS
              - generic [ref=e769] [cursor=pointer]:
                - radio "SAT" [ref=e770]
                - text: SAT
              - generic [ref=e771] [cursor=pointer]:
                - radio "General English" [ref=e772]
                - text: General English
          - generic [ref=e773]:
            - generic [ref=e774]:
              - generic [ref=e775]: Текущий уровень или результат
              - combobox "Текущий уровень или результат" [ref=e776]:
                - option "Не указывать" [selected]
                - option "Не знаю"
                - option "Beginner / A1"
                - option "Elementary / A2"
                - option "Intermediate / B1"
                - option "Upper-Intermediate / B2"
                - option "Advanced / C1"
            - generic [ref=e777]:
              - generic [ref=e778]: Желаемый результат
              - textbox "Желаемый результат" [ref=e779]:
                - /placeholder: Например, IELTS 7.0
            - generic [ref=e780]:
              - generic [ref=e781]: Когда планируете сдавать экзамен
              - combobox "Когда планируете сдавать экзамен" [ref=e782]:
                - option "Не указывать" [selected]
                - option "Ещё не решил"
                - option "В ближайшие 1–2 месяца"
                - option "Через 3–6 месяцев"
                - option "Через полгода и позже"
          - group "Удобный способ связи *" [ref=e783]:
            - generic [ref=e785]:
              - generic [ref=e786] [cursor=pointer]:
                - radio "WhatsApp" [ref=e787]
                - text: WhatsApp
              - generic [ref=e788] [cursor=pointer]:
                - radio "Telegram" [ref=e789]
                - text: Telegram
              - generic [ref=e790] [cursor=pointer]:
                - radio "Звонок" [ref=e791]
                - text: Звонок
          - button "Отправить заявку" [ref=e792]
          - paragraph [ref=e795]: Нажимая кнопку, вы соглашаетесь с политикой конфиденциальности и обработкой персональных данных.
  - contentinfo [ref=e796]:
    - generic [ref=e797]:
      - generic [ref=e798]:
        - generic [ref=e799]:
          - paragraph [ref=e800]: FAST EDUCATION
          - paragraph [ref=e802]: Онлайн-школа подготовки к IELTS, SAT и повышения уровня английского языка.
          - paragraph [ref=e803]: IELTS • SAT • General English
        - navigation "Навигация в подвале" [ref=e804]:
          - list [ref=e805]:
            - listitem [ref=e806]:
              - link "О школе" [ref=e807]:
                - /url: "#about"
            - listitem [ref=e808]:
              - link "Направления" [ref=e809]:
                - /url: "#directions"
            - listitem [ref=e810]:
              - link "Диагностика" [ref=e811]:
                - /url: "#diagnostic"
            - listitem [ref=e812]:
              - link "Программы и цены" [ref=e813]:
                - /url: "#plans"
            - listitem [ref=e814]:
              - link "Преподаватели" [ref=e815]:
                - /url: "#teachers"
            - listitem [ref=e816]:
              - link "FAQ" [ref=e817]:
                - /url: "#faq"
        - generic [ref=e818]:
          - list [ref=e819]:
            - listitem [ref=e820]:
              - link "Instagram @fasteducation" [ref=e821]:
                - /url: "#"
                - generic [ref=e822]: Instagram
                - generic [ref=e823]: "@fasteducation"
            - listitem [ref=e824]:
              - link "WhatsApp +7 (___) ___-__-__" [ref=e825]:
                - /url: "#"
                - generic [ref=e826]: WhatsApp
                - generic [ref=e827]: +7 (___) ___-__-__
            - listitem [ref=e828]:
              - link "Telegram @fasteducation" [ref=e829]:
                - /url: "#"
                - generic [ref=e830]: Telegram
                - generic [ref=e831]: "@fasteducation"
            - listitem [ref=e832]:
              - link "Электронная почта hello@fasteducation.kz" [ref=e833]:
                - /url: "#"
                - generic [ref=e834]: Электронная почта
                - generic [ref=e835]: hello@fasteducation.kz
          - paragraph [ref=e836]: Контакты — заглушки. Подставьте реальные в src/content/site.ts
      - generic [ref=e838]:
        - paragraph [ref=e839]:
          - generic [ref=e840]: ИП «наименование»
          - generic [ref=e841]: "БИН/ИИН: ————————————"
          - generic [ref=e842]: Республика Казахстан
        - paragraph [ref=e843]:
          - link "Политика конфиденциальности" [ref=e844]:
            - /url: "#"
          - link "Публичная оферта" [ref=e845]:
            - /url: "#"
  - alert [ref=e846]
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