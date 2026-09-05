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
    - generic [ref=e118]:
      - generic [ref=e119]:
        - heading "Не просто онлайн-уроки, а понятный путь к вашей цели" [level=2] [ref=e120]
        - generic [ref=e121]:
          - paragraph [ref=e122]: FAST EDUCATION — онлайн-школа подготовки к IELTS, SAT и повышения общего уровня английского языка.
          - paragraph [ref=e123]: "Перед началом обучения мы проводим бесплатную диагностику. Она помогает определить стартовый уровень ученика, найти основные пробелы и выбрать подходящий формат: Standard или Intensive."
          - paragraph [ref=e124]: В наших группах занимается не более 6 учеников. Благодаря этому преподаватель может работать с каждым, проверять задания, разбирать ошибки и отслеживать прогресс.
      - list [ref=e126]:
        - listitem [ref=e127]:
          - generic [ref=e128]: Только онлайн
        - listitem [ref=e130]:
          - generic [ref=e131]: До 6 учеников в группе
        - listitem [ref=e133]:
          - generic [ref=e134]: Программа под уровень и цель
        - listitem [ref=e136]:
          - generic [ref=e137]: Регулярная обратная связь
        - listitem [ref=e139]:
          - generic [ref=e140]: Практика на каждом занятии
    - generic [ref=e144]:
      - heading "Выберите свою цель" [level=2] [ref=e145]
      - generic [ref=e146]:
        - article [ref=e147]:
          - generic [ref=e148]:
            - generic [ref=e149]:
              - generic [ref=e150]: IELTS
              - generic [ref=e151]: "01"
            - generic [ref=e152]:
              - paragraph [ref=e153]: Системная подготовка по основным разделам экзамена.
              - list [ref=e154]:
                - listitem [ref=e155]: Listening
                - listitem [ref=e156]: Reading
                - listitem [ref=e157]: Writing
                - listitem [ref=e158]: Speaking
            - button "Подробнее об IELTS" [ref=e160]
        - article [ref=e163]:
          - generic [ref=e164]:
            - generic [ref=e165]:
              - generic [ref=e166]: SAT
              - generic [ref=e167]: "02"
            - generic [ref=e168]:
              - paragraph [ref=e169]: Последовательное изучение необходимых тем и регулярная практика.
              - list [ref=e170]:
                - listitem [ref=e171]: Разбор заданий
                - listitem [ref=e172]: Устранение пробелов
                - listitem [ref=e173]: Скорость решения
                - listitem [ref=e174]: Работа над ошибками
            - button "Подробнее о SAT" [ref=e176]
        - article [ref=e179]:
          - generic [ref=e180]:
            - generic [ref=e181]:
              - generic [ref=e182]: General English
              - generic [ref=e183]: "03"
            - generic [ref=e184]:
              - paragraph [ref=e185]: Курс для повышения общего уровня английского и развития уверенной речи.
              - list [ref=e186]:
                - listitem [ref=e187]: Разговорная речь
                - listitem [ref=e188]: Грамматика
                - listitem [ref=e189]: Словарный запас
                - listitem [ref=e190]: Понимание на слух
                - listitem [ref=e191]: Чтение и письмо
            - button "Подробнее об English" [ref=e193]
      - dialog [ref=e198]:
        - button "Закрыть окно" [ref=e199]
        - generic [ref=e202]:
          - generic [ref=e203]:
            - paragraph [ref=e204]: Международный экзамен
            - heading "IELTS" [level=3] [ref=e205]
          - generic [ref=e206]:
            - paragraph [ref=e207]: Разберём структуру экзамена, типовые задания, критерии оценивания и стратегии выполнения.
            - paragraph [ref=e208]: Особое внимание уделим вашим слабым разделам — их определяет диагностика перед стартом.
            - paragraph [ref=e209]: В программе
            - list [ref=e210]:
              - listitem [ref=e211]: Listening
              - listitem [ref=e212]: Reading
              - listitem [ref=e213]: Writing
              - listitem [ref=e214]: Speaking
            - link "Записаться на диагностику" [ref=e215]:
              - /url: "#lead"
    - generic [ref=e220]:
      - generic [ref=e221]:
        - generic [ref=e222]:
          - heading "Максимум 6 учеников в группе" [level=2] [ref=e223]
          - paragraph [ref=e224]: Мы сознательно ограничили количество учеников. В большой онлайн-группе преподаватель физически не успевает полноценно работать с каждым.
          - paragraph [ref=e225]: "В группе до 6 человек ученик получает:"
        - generic [ref=e226]:
          - generic [ref=e227]:
            - generic [ref=e228]: "01"
            - generic [ref=e230]: больше внимания преподавателя
          - generic [ref=e231]:
            - generic [ref=e232]: "02"
            - generic [ref=e234]: больше разговорной практики
          - generic [ref=e235]:
            - generic [ref=e236]: "03"
            - generic [ref=e238]: подробный разбор ошибок
          - generic [ref=e239]:
            - generic [ref=e240]: "04"
            - generic [ref=e242]: возможность задавать вопросы
          - generic [ref=e243]:
            - generic [ref=e244]: "05"
            - generic [ref=e246]: регулярную обратную связь
          - generic [ref=e247]:
            - generic [ref=e248]: "06"
            - generic [ref=e250]: контроль выполнения заданий
      - generic [ref=e251]:
        - generic [ref=e252]:
          - heading "Обучение начинается с диагностики" [level=3] [ref=e253]
          - paragraph [ref=e254]: Мы не рекомендуем курс наугад. Сначала определяем стартовую точку, цель и доступный срок, а затем предлагаем подходящий формат.
        - generic [ref=e255]:
          - heading "Standard и Intensive" [level=3] [ref=e256]
          - paragraph [ref=e257]: Standard подходит для последовательной подготовки при достаточном количестве времени. Intensive — тем, у кого экзамен уже скоро и кто готов заниматься чаще.
        - generic [ref=e258]:
          - heading "Полностью онлайн" [level=3] [ref=e259]
          - paragraph [ref=e260]: Занимайтесь из любого города или страны. Потребуются интернет, компьютер или планшет, камера и микрофон.
        - generic [ref=e261]:
          - heading "Практика английского с иностранцем" [level=3] [ref=e262]
          - paragraph [ref=e263]: В General English одно из четырёх еженедельных занятий проходит с иностранным преподавателем. Это помогает привыкнуть к живой речи, улучшить понимание на слух и увереннее говорить.
    - generic [ref=e266]:
      - generic [ref=e267]:
        - generic [ref=e268]:
          - heading "Не знаете, с чего начать?" [level=2] [ref=e269]
          - paragraph [ref=e270]: "Пройдите бесплатную диагностику перед выбором программы. Мы поможем определить:"
        - list [ref=e271]:
          - listitem [ref=e272]: ваш текущий уровень
          - listitem [ref=e273]: сильные и слабые стороны
          - listitem [ref=e274]: основные пробелы
          - listitem [ref=e275]: подходящий формат обучения
          - listitem [ref=e276]: рекомендуемую интенсивность
          - listitem [ref=e277]: ориентировочный срок подготовки
      - heading "Как проходит диагностика" [level=3] [ref=e278]
      - list [ref=e279]:
        - listitem [ref=e280]:
          - generic [ref=e281]: Шаг 1
          - heading "Оставьте заявку" [level=4] [ref=e285]
          - paragraph [ref=e286]: "Выберите направление: IELTS, SAT или General English. Менеджер свяжется с вами и согласует удобное время."
        - listitem [ref=e287]:
          - generic [ref=e288]: Шаг 2
          - heading "Пройдите тестирование" [level=4] [ref=e292]
          - paragraph [ref=e293]: Содержание диагностики зависит от выбранного направления и может включать письменные задания, тесты и короткую беседу.
        - listitem [ref=e294]:
          - generic [ref=e295]: Шаг 3
          - heading "Получите разбор" [level=4] [ref=e299]
          - paragraph [ref=e300]: Мы объясним ваш текущий уровень, обозначим слабые места и расскажем, над чем необходимо работать.
        - listitem [ref=e301]:
          - generic [ref=e302]: Шаг 4
          - heading "Получите рекомендацию" [level=4] [ref=e306]
          - paragraph [ref=e307]: Подберём подходящую программу — Standard или Intensive — и определим ориентировочный срок обучения.
      - generic [ref=e308]:
        - link "Записаться на диагностику" [ref=e309]:
          - /url: "#lead"
        - paragraph [ref=e312]: Диагностика проводится бесплатно и не обязывает вас приобретать курс.
    - generic [ref=e315]:
      - heading "Программы и стоимость" [level=2] [ref=e316]
      - generic [ref=e317]:
        - article [ref=e318]:
          - heading "General English" [level=3] [ref=e320]
          - list [ref=e321]:
            - listitem [ref=e322]: 3 занятия с местным преподавателем
            - listitem [ref=e324]: 1 занятие с иностранным преподавателем
            - listitem [ref=e326]: Онлайн
            - listitem [ref=e328]: Группа до 6 учеников
          - generic [ref=e330]:
            - paragraph [ref=e331]: 4 занятия в неделю
            - paragraph [ref=e332]: 60 минут
          - generic [ref=e333]:
            - paragraph [ref=e334]: 36 000 ₸в месяц
            - link "Записаться" [ref=e335]:
              - /url: "#lead"
        - article [ref=e338]:
          - generic [ref=e339]:
            - heading "IELTS Standard" [level=3] [ref=e340]
            - paragraph [ref=e341]: Standard
          - list [ref=e342]:
            - listitem [ref=e343]: Подготовка по всем разделам IELTS
            - listitem [ref=e345]: Онлайн
            - listitem [ref=e347]: Группа до 6 учеников
            - listitem [ref=e349]: Подходит ученикам, у которых достаточно времени до экзамена и которые хотят заниматься в стабильном темпе.
          - generic [ref=e350]:
            - paragraph [ref=e351]: 3 занятия в неделю
            - paragraph [ref=e352]: 90 минут
          - generic [ref=e353]:
            - paragraph [ref=e354]: 68 000 ₸
            - link "Выбрать Standard" [ref=e355]:
              - /url: "#lead"
        - article [ref=e358]:
          - generic [ref=e359]:
            - heading "IELTS Intensive" [level=3] [ref=e360]
            - paragraph [ref=e361]: Intensive
          - list [ref=e362]:
            - listitem [ref=e363]: Интенсивная подготовка по всем разделам IELTS
            - listitem [ref=e365]: Онлайн
            - listitem [ref=e367]: Группа до 6 учеников
            - listitem [ref=e369]: Подходит ученикам, у которых до экзамена осталось мало времени и которые готовы к высокой учебной нагрузке.
          - generic [ref=e370]:
            - paragraph [ref=e371]: 5 занятий в неделю
            - paragraph [ref=e372]: 90 минут
          - generic [ref=e373]:
            - paragraph [ref=e374]: 85 000 ₸
            - link "Выбрать Intensive" [ref=e375]:
              - /url: "#lead"
        - article [ref=e378]:
          - generic [ref=e379]:
            - heading "SAT Standard" [level=3] [ref=e380]
            - paragraph [ref=e381]: Standard
          - list [ref=e382]:
            - listitem [ref=e383]: Последовательное изучение тем
            - listitem [ref=e385]: Практика экзаменационных заданий
            - listitem [ref=e387]: Онлайн
            - listitem [ref=e389]: Группа до 6 учеников
            - listitem [ref=e391]: Подходит для планомерной подготовки при достаточном количестве времени до экзамена.
          - generic [ref=e392]:
            - paragraph [ref=e393]: 4 занятия в неделю
            - paragraph [ref=e394]: 60 минут
          - generic [ref=e395]:
            - paragraph [ref=e396]: 70 000 ₸
            - link "Выбрать Standard" [ref=e397]:
              - /url: "#lead"
        - article [ref=e400]:
          - generic [ref=e401]:
            - heading "SAT Intensive" [level=3] [ref=e402]
            - paragraph [ref=e403]: Intensive
          - list [ref=e404]:
            - listitem [ref=e405]: Ускоренная подготовка
            - listitem [ref=e407]: Интенсивная практика
            - listitem [ref=e409]: Онлайн
            - listitem [ref=e411]: Группа до 6 учеников
            - listitem [ref=e413]: Подходит ученикам, которым необходимо подготовиться в ограниченный срок.
          - generic [ref=e414]:
            - paragraph [ref=e415]: 6 занятий в неделю
            - paragraph [ref=e416]: 60 минут
          - generic [ref=e417]:
            - paragraph [ref=e418]: 95 000 ₸
            - link "Выбрать Intensive" [ref=e419]:
              - /url: "#lead"
      - generic [ref=e422]:
        - generic [ref=e423]:
          - heading "Не знаете, какой тариф выбрать?" [level=3] [ref=e424]
          - paragraph [ref=e425]: Не ориентируйтесь только на количество занятий. Подходящий формат зависит от вашего уровня, цели и времени до экзамена.
        - link "Получить рекомендацию бесплатно" [ref=e426]:
          - /url: "#lead"
    - generic [ref=e431]:
      - heading "Выберите подходящий темп" [level=2] [ref=e432]
      - generic [ref=e433]:
        - generic [ref=e434]:
          - heading "Standard" [level=3] [ref=e436]
          - paragraph [ref=e438]: "Рекомендуем, если:"
          - list [ref=e439]:
            - listitem [ref=e440]: до экзамена ещё достаточно времени
            - listitem [ref=e441]: вам подходит размеренный график
            - listitem [ref=e442]: вы хотите последовательно закрыть пробелы
            - listitem [ref=e443]: можете регулярно выполнять домашние задания
        - generic [ref=e444]:
          - heading "Intensive" [level=3] [ref=e446]
          - paragraph [ref=e448]: "Рекомендуем, если:"
          - list [ref=e449]:
            - listitem [ref=e450]: до экзамена осталось мало времени
            - listitem [ref=e451]: необходимо быстрее повысить результат
            - listitem [ref=e452]: вы готовы заниматься почти каждый день
            - listitem [ref=e453]: можете выделять дополнительное время на самостоятельную подготовку
      - paragraph [ref=e454]: Окончательную рекомендацию преподаватель даст после диагностики.
    - generic [ref=e457]:
      - heading "Как проходит обучение" [level=2] [ref=e458]
      - list [ref=e459]:
        - listitem [ref=e460]:
          - generic [ref=e461]: "01"
          - heading "Бесплатная диагностика" [level=3] [ref=e462]
          - paragraph [ref=e463]: Определяем ваш уровень, цель и слабые места.
        - listitem [ref=e464]:
          - generic [ref=e465]: "02"
          - heading "Подбор программы" [level=3] [ref=e466]
          - paragraph [ref=e467]: Рекомендуем направление, формат и интенсивность обучения.
        - listitem [ref=e468]:
          - generic [ref=e469]: "03"
          - heading "Распределение в группу" [level=3] [ref=e470]
          - paragraph [ref=e471]: Подбираем группу с подходящим уровнем и удобным расписанием.
        - listitem [ref=e472]:
          - generic [ref=e473]: "04"
          - heading "Онлайн-занятия" [level=3] [ref=e474]
          - paragraph [ref=e475]: Вы подключаетесь к занятиям по расписанию и получаете учебные материалы.
        - listitem [ref=e476]:
          - generic [ref=e477]: "05"
          - heading "Домашние задания" [level=3] [ref=e478]
          - paragraph [ref=e479]: Закрепляете пройденные темы и получаете обратную связь от преподавателя.
        - listitem [ref=e480]:
          - generic [ref=e481]: "06"
          - heading "Контроль прогресса" [level=3] [ref=e482]
          - paragraph [ref=e483]: Преподаватель отслеживает результаты и корректирует акценты программы.
    - generic [ref=e487]:
      - heading "Что получает ученик" [level=2] [ref=e488]
      - list [ref=e489]:
        - listitem [ref=e490]: Онлайн-занятия по расписанию
        - listitem [ref=e492]: Учебную программу по своему уровню
        - listitem [ref=e494]: Материалы для подготовки
        - listitem [ref=e496]: Домашние задания
        - listitem [ref=e498]: Проверку и разбор ошибок
        - listitem [ref=e500]: Обратную связь от преподавателя
        - listitem [ref=e502]: Практику в небольшой группе
        - listitem [ref=e504]: Контроль прогресса
        - listitem [ref=e506]: Рекомендации по самостоятельной подготовке
    - generic [ref=e510]:
      - generic [ref=e511]:
        - heading "Учитесь у преподавателей, которые умеют объяснять" [level=2] [ref=e512]
        - paragraph [ref=e513]: Наши преподаватели не просто дают задания, а помогают понять материал, разобрать ошибки и применять знания на практике.
      - generic [ref=e514]:
        - article [ref=e515]:
          - generic [ref=e516]:
            - heading "Имя преподавателя" [level=3] [ref=e517]
            - paragraph [ref=e518]: Преподаватель IELTS
          - generic [ref=e519]:
            - generic [ref=e520]:
              - term [ref=e521]: "Опыт преподавания:"
              - definition [ref=e522]: — лет
            - generic [ref=e523]:
              - term [ref=e524]: "IELTS:"
              - definition [ref=e525]: —
            - generic [ref=e526]:
              - term [ref=e527]: "Образование:"
              - definition [ref=e528]: университет, специальность
            - generic [ref=e529]:
              - term [ref=e530]: "Специализация:"
              - definition [ref=e531]: Writing, Speaking
            - generic [ref=e532]:
              - term [ref=e533]: "Языки преподавания:"
              - definition [ref=e534]: русский, английский
          - paragraph [ref=e535]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
        - article [ref=e536]:
          - generic [ref=e537]:
            - heading "Имя преподавателя" [level=3] [ref=e538]
            - paragraph [ref=e539]: Преподаватель SAT
          - generic [ref=e540]:
            - generic [ref=e541]:
              - term [ref=e542]: "Опыт преподавания:"
              - definition [ref=e543]: — лет
            - generic [ref=e544]:
              - term [ref=e545]: "SAT:"
              - definition [ref=e546]: —
            - generic [ref=e547]:
              - term [ref=e548]: "Образование:"
              - definition [ref=e549]: университет, специальность
            - generic [ref=e550]:
              - term [ref=e551]: "Специализация:"
              - definition [ref=e552]: Math, Reading
            - generic [ref=e553]:
              - term [ref=e554]: "Языки преподавания:"
              - definition [ref=e555]: русский, английский
          - paragraph [ref=e556]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
        - article [ref=e557]:
          - generic [ref=e558]:
            - heading "Имя преподавателя" [level=3] [ref=e559]
            - paragraph [ref=e560]: Преподаватель General English
          - generic [ref=e561]:
            - generic [ref=e562]:
              - term [ref=e563]: "Опыт преподавания:"
              - definition [ref=e564]: — лет
            - generic [ref=e565]:
              - term [ref=e566]: "Образование:"
              - definition [ref=e567]: университет, специальность
            - generic [ref=e568]:
              - term [ref=e569]: "Специализация:"
              - definition [ref=e570]: разговорная практика, грамматика
            - generic [ref=e571]:
              - term [ref=e572]: "Языки преподавания:"
              - definition [ref=e573]: русский, казахский, английский
          - paragraph [ref=e574]: «Помогаю ученикам систематизировать знания, разобраться в сложных темах и уверенно двигаться к своей цели.»
        - article [ref=e575]:
          - generic [ref=e576]:
            - heading "Имя преподавателя" [level=3] [ref=e577]
            - paragraph [ref=e578]: Speaking Teacher
          - generic [ref=e580]:
            - generic [ref=e581]:
              - term [ref=e582]: "Страна:"
              - definition [ref=e583]: —
            - generic [ref=e584]:
              - term [ref=e585]: "Опыт преподавания:"
              - definition [ref=e586]: — лет
            - generic [ref=e587]:
              - term [ref=e588]: "Специализация:"
              - definition [ref=e589]: разговорный английский
            - generic [ref=e590]:
              - term [ref=e591]: "Занятия:"
              - definition [ref=e592]: General English
      - paragraph [ref=e593]: Карточки заполнены демо-данными. Замените их в src/content/site.ts перед публикацией.
      - link "Познакомиться с преподавателями" [ref=e595]:
        - /url: "#lead"
    - generic [ref=e601]:
      - generic [ref=e602]:
        - heading "Для кого подходят наши курсы" [level=2] [ref=e603]
        - paragraph [ref=e604]: "FAST EDUCATION подойдёт вам, если вы:"
      - list [ref=e605]:
        - listitem [ref=e606]: планируете сдавать IELTS
        - listitem [ref=e608]: готовитесь к поступлению и сдаче SAT
        - listitem [ref=e610]: хотите повысить общий уровень английского
        - listitem [ref=e612]: понимаете грамматику, но боитесь говорить
        - listitem [ref=e614]: самостоятельно занимаетесь, но не видите прогресса
        - listitem [ref=e616]: не знаете, с чего начать подготовку
        - listitem [ref=e618]: ищете небольшую онлайн-группу
        - listitem [ref=e620]: хотите получить понятный план обучения
    - generic [ref=e625]:
      - heading "Частые вопросы" [level=2] [ref=e627]
      - generic [ref=e628]:
        - generic [ref=e629]:
          - heading [level=3] [ref=e630]:
            - button "Занятия проходят онлайн или офлайн?" [expanded] [ref=e631]
          - region "Занятия проходят онлайн или офлайн?" [ref=e635]:
            - paragraph [ref=e636]: Все занятия FAST EDUCATION проходят только онлайн. Вы можете заниматься из любого города или страны.
        - heading [level=3] [ref=e638]:
          - button "Сколько учеников будет в группе?" [ref=e639]
        - heading [level=3] [ref=e644]:
          - button "Можно ли сразу записаться на курс?" [ref=e645]
        - heading [level=3] [ref=e650]:
          - button "Сколько длится обучение?" [ref=e651]
        - heading [level=3] [ref=e656]:
          - button "Как выбрать между Standard и Intensive?" [ref=e657]
        - heading [level=3] [ref=e662]:
          - button "Гарантируете ли вы определённый балл?" [ref=e663]
        - heading [level=3] [ref=e668]:
          - button "Нужно ли покупать учебники?" [ref=e669]
        - heading [level=3] [ref=e674]:
          - button "Можно ли заниматься с телефона?" [ref=e675]
        - heading [level=3] [ref=e680]:
          - button "Есть ли индивидуальные занятия?" [ref=e681]
        - heading [level=3] [ref=e686]:
          - button "Есть ли пробное занятие?" [ref=e687]
        - heading [level=3] [ref=e692]:
          - button "Можно ли поменять программу?" [ref=e693]
        - heading [level=3] [ref=e698]:
          - button "Когда начинаются ближайшие группы?" [ref=e699]
    - generic [ref=e705]:
      - heading "Сделайте первый шаг к своей цели" [level=2] [ref=e706]
      - generic [ref=e707]:
        - paragraph [ref=e708]: Не покупайте курс наугад.
        - paragraph [ref=e709]: Пройдите бесплатную диагностику, узнайте свой текущий уровень и получите рекомендацию по формату и ориентировочному сроку обучения.
      - link "Пройти бесплатную диагностику" [ref=e710]:
        - /url: "#lead"
      - generic [ref=e713]:
        - generic [ref=e714]: IELTS • SAT • General English
        - generic [ref=e715]: Онлайн • До 6 учеников в группе
    - generic [ref=e719]:
      - generic [ref=e720]:
        - heading "Запишитесь на бесплатную диагностику" [level=2] [ref=e721]
        - paragraph [ref=e722]: Заполните форму — мы свяжемся с вами и согласуем удобное время.
        - paragraph [ref=e723]: Диагностика бесплатна и не обязывает вас приобретать курс.
      - generic [ref=e724]:
        - generic [ref=e725]:
          - generic [ref=e726]:
            - generic [ref=e727]: Имя *
            - textbox "Имя *" [ref=e728]:
              - /placeholder: Как к вам обращаться
          - generic [ref=e729]:
            - generic [ref=e730]: Номер телефона *
            - textbox "Номер телефона *" [ref=e731]:
              - /placeholder: +7 (___) ___-__-__
          - generic [ref=e732]:
            - generic [ref=e733]: Возраст *
            - textbox "Возраст *" [ref=e734]:
              - /placeholder: Например, 17
          - generic [ref=e735]:
            - generic [ref=e736]: Город *
            - textbox "Город *" [active] [ref=e737]:
              - /placeholder: Откуда вы подключаетесь
        - group "Направление *" [ref=e738]:
          - generic [ref=e740]:
            - generic [ref=e741] [cursor=pointer]:
              - radio "IELTS" [ref=e742]
              - text: IELTS
            - generic [ref=e743] [cursor=pointer]:
              - radio "SAT" [ref=e744]
              - text: SAT
            - generic [ref=e745] [cursor=pointer]:
              - radio "General English" [ref=e746]
              - text: General English
        - generic [ref=e747]:
          - generic [ref=e748]:
            - generic [ref=e749]: Текущий уровень или результат
            - combobox "Текущий уровень или результат" [ref=e750]:
              - option "Не указывать" [selected]
              - option "Не знаю"
              - option "Beginner / A1"
              - option "Elementary / A2"
              - option "Intermediate / B1"
              - option "Upper-Intermediate / B2"
              - option "Advanced / C1"
          - generic [ref=e751]:
            - generic [ref=e752]: Желаемый результат
            - textbox "Желаемый результат" [ref=e753]:
              - /placeholder: Например, IELTS 7.0
          - generic [ref=e754]:
            - generic [ref=e755]: Когда планируете сдавать экзамен
            - combobox "Когда планируете сдавать экзамен" [ref=e756]:
              - option "Не указывать" [selected]
              - option "Ещё не решил"
              - option "В ближайшие 1–2 месяца"
              - option "Через 3–6 месяцев"
              - option "Через полгода и позже"
        - group "Удобный способ связи *" [ref=e757]:
          - generic [ref=e759]:
            - generic [ref=e760] [cursor=pointer]:
              - radio "WhatsApp" [ref=e761]
              - text: WhatsApp
            - generic [ref=e762] [cursor=pointer]:
              - radio "Telegram" [ref=e763]
              - text: Telegram
            - generic [ref=e764] [cursor=pointer]:
              - radio "Звонок" [ref=e765]
              - text: Звонок
        - button "Отправить заявку" [ref=e766]
        - paragraph [ref=e769]: Нажимая кнопку, вы соглашаетесь с политикой конфиденциальности и обработкой персональных данных.
  - contentinfo [ref=e770]:
    - generic [ref=e771]:
      - generic [ref=e772]:
        - generic [ref=e773]:
          - paragraph [ref=e774]: FAST EDUCATION
          - paragraph [ref=e776]: Онлайн-школа подготовки к IELTS, SAT и повышения уровня английского языка.
          - paragraph [ref=e777]: IELTS • SAT • General English
        - navigation "Навигация в подвале" [ref=e778]:
          - list [ref=e779]:
            - listitem [ref=e780]:
              - link "О школе" [ref=e781]:
                - /url: "#about"
            - listitem [ref=e782]:
              - link "Направления" [ref=e783]:
                - /url: "#directions"
            - listitem [ref=e784]:
              - link "Диагностика" [ref=e785]:
                - /url: "#diagnostic"
            - listitem [ref=e786]:
              - link "Программы и цены" [ref=e787]:
                - /url: "#plans"
            - listitem [ref=e788]:
              - link "Преподаватели" [ref=e789]:
                - /url: "#teachers"
            - listitem [ref=e790]:
              - link "FAQ" [ref=e791]:
                - /url: "#faq"
        - generic [ref=e792]:
          - list [ref=e793]:
            - listitem [ref=e794]:
              - link "Instagram @fasteducation" [ref=e795]:
                - /url: "#"
                - generic [ref=e796]: Instagram
                - generic [ref=e797]: "@fasteducation"
            - listitem [ref=e798]:
              - link "WhatsApp +7 (___) ___-__-__" [ref=e799]:
                - /url: "#"
                - generic [ref=e800]: WhatsApp
                - generic [ref=e801]: +7 (___) ___-__-__
            - listitem [ref=e802]:
              - link "Telegram @fasteducation" [ref=e803]:
                - /url: "#"
                - generic [ref=e804]: Telegram
                - generic [ref=e805]: "@fasteducation"
            - listitem [ref=e806]:
              - link "Электронная почта hello@fasteducation.kz" [ref=e807]:
                - /url: "#"
                - generic [ref=e808]: Электронная почта
                - generic [ref=e809]: hello@fasteducation.kz
          - paragraph [ref=e810]: Контакты — заглушки. Подставьте реальные в src/content/site.ts
      - generic [ref=e812]:
        - paragraph [ref=e813]:
          - generic [ref=e814]: ИП «наименование»
          - generic [ref=e815]: "БИН/ИИН: ————————————"
          - generic [ref=e816]: Республика Казахстан
        - paragraph [ref=e817]:
          - link "Политика конфиденциальности" [ref=e818]:
            - /url: "#"
          - link "Публичная оферта" [ref=e819]:
            - /url: "#"
  - alert [ref=e820]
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