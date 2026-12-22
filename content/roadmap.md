# Дорожная карта инженера прямого внедрения (FDE): 15 шагов

> **Редакционная справка FDE Craft.** Это полный русскоязычный перевод открытой карты компетенций Amit Shekhar (Outcome School, Apache 2.0). Материал одинаково полезен в двух сценариях:
> - **Разработчику** — как последовательный план входа в прикладной ИИ с нуля до системного дизайна (отметки изученных шагов сохраняются прямо в вашем браузере).
> - **Тимлиду и CTO** — как готовая матрица из 15 тем для оценки кругозора инженеров, составления планов развития и проведения технических собеседований.

## Оглавление

- [Кто такой инженер по внедрению ИИ у заказчика?](#кто-такой-инженер-по-внедрению-ии-у-заказчика)
- [Этапы работы FDE с заказчиком](#этапы-работы-fde-с-заказчиком)
- [Как пользоваться этим планом](#как-пользоваться-этим-планом)
- [Шаг 0. Что нужно знать с самого начала](#шаг-0-что-нужно-знать-с-самого-начала)
- [Шаг 1. Основы ИИ и машинного обучения](#шаг-1-основы-ии-и-машинного-обучения)
- [Шаг 2. Как работают большие языковые модели](#шаг-2-как-работают-большие-языковые-модели)
- [Шаг 3. Как выбрать модель для заказчика](#шаг-3-как-выбрать-модель-для-заказчика)
- [Шаг 4. Проектирование промптов и контекста](#шаг-4-проектирование-промптов-и-контекста)
- [Шаг 5. RAG на данных заказчика](#шаг-5-rag-на-данных-заказчика)
- [Шаг 6. ИИ-агенты и подключение инструментов](#шаг-6-ии-агенты-и-подключение-инструментов)
- [Шаг 7. Разработка агентов и быстрое прототипирование с кодинг-агентами](#шаг-7-разработка-агентов-и-быстрое-прототипирование-с-кодинг-агентами)
- [Шаг 8. Оценка и наблюдаемость: как показать заказчику пользу системы](#шаг-8-оценка-и-наблюдаемость-как-показать-заказчику-пользу-системы)
- [Шаг 9. Безопасность, защита и доверие к ИИ](#шаг-9-безопасность-защита-и-доверие-к-ии)
- [Шаг 10. Задержка и стоимость в эксплуатации](#шаг-10-задержка-и-стоимость-в-эксплуатации)
- [Шаг 11. Дообучение и адаптация моделей](#шаг-11-дообучение-и-адаптация-моделей)
- [Шаг 12. Проектирование и инфраструктура ИИ-систем](#шаг-12-проектирование-и-инфраструктура-ии-систем)
- [Шаг 13. Задача заказчика: голосовой ИИ-агент реального времени](#шаг-13-задача-заказчика-голосовой-ии-агент-реального-времени)
- [Шаг 14. Подготовка к собеседованиям на позицию FDE](#шаг-14-подготовка-к-собеседованиям-на-позицию-fde)

## Кто такой инженер по внедрению ИИ у заказчика?

Forward Deployed Engineer (FDE) — это инженер-программист, работающий непосредственно в контуре заказчика. Его задача — довести ИИ-систему от первой демонстрации до стабильной промышленной эксплуатации: встроить её в действующие программы и повседневные операции клиента на реальных данных.

Продуктовый ИИ-инженер развивает базовую платформу для всего рынка сразу. FDE добивается того, чтобы технология принесла результат конкретному предприятию, а проверенные полевые решения возвращает обратно в продуктовую команду.

На практике работа FDE соединяет три инженерные грани:

- **Прикладной разработчик.** Пишет промышленный код, собирает конвейеры RAG и агентные сценарии, подключает внутренние API и выводит сервис в рабочий контур.
- **Диагност бизнес-задачи.** Вместе с заказчиком отделяет поверхностный симптом от реального узкого места в процессе и переводит размытое пожелание в точный критерий приёмки.
- **Инженер доверия и надёжности.** Подтверждает пользу системы испытаниями и цифрами, выстраивает защиту данных и на равных объясняет архитектурные компромиссы как разработчикам, так и руководителям бизнеса.

По этой причине широкий инженерный кругозор для FDE важнее узкой академической специализации. Необходимо уверенно ориентироваться в устройстве LLM, RAG, агентных циклов, стендов оценки (evals), оптимизации инференса, информационной безопасности и системной архитектуры — чтобы прямо на рабочей встрече с клиентом принимать технически грамотные решения.

## Этапы работы FDE с заказчиком

Почти все проекты FDE проходят через одни и те же этапы. Шаги этого плана выстроены в том же порядке.

| Этап | Что делает FDE | Шаги плана |
| --- | --- | --- |
| Разобраться в задаче | Выясняет, в чём проблема заказчика и что будет считаться успехом. | Шаг 0 |
| Освоить инструменты | Разбирается, что ИИ может, чего не может и почему. | Шаги 1, 2, 3 |
| Собрать прототип | За несколько дней, а не месяцев, готовит работающую демонстрацию на данных заказчика. | Шаги 4, 5, 6, 7 |
| Доказать пользу | Измеряет качество с помощью проверок и показывает цифры. | Шаг 8 |
| Подготовить систему к эксплуатации | Делает систему безопасной, защищённой, быстрой и доступной по цене. | Шаги 9, 10, 11 |
| Развернуть систему | Проектирует систему целиком и выбирает, где она будет работать. | Шаг 12 |
| Решить реальную задачу | Объединяет всё изученное в одной системе промышленного уровня. | Шаг 13 |

## Как пользоваться этим планом

План рассчитан на то, что вы будете идти по порядку. Начать можно и без предварительной подготовки в области ИИ.

- Не пропускайте шаги: каждый опирается на предыдущий.
- Внутри шага читайте статьи в указанном порядке. В каждой на примерах и простым языком разобрано одно понятие.
- Если по той же теме есть видео, ссылка на него стоит сразу после статьи. Можно сначала прочитать статью, а потом посмотреть видео или наоборот.
- После каждого шага спросите себя: «Если завтра заказчик спросит меня об этом, смогу ли я объяснить суть и принять решение?» Если да — переходите к следующему шагу.
- Все статьи доступны бесплатно и написаны для начинающих: без жаргона и без расчёта на то, что вы уже знакомы с темой.

Начнём.

## Шаг 0. Что нужно знать с самого начала

Прежде чем вдаваться в подробности, познакомьтесь с шестью терминами, без которых не обходится ни один разговор о разработке ИИ-систем:

- LLM — большая языковая модель.
- RAG — генерация с дополнением контекста результатами поиска.
- MCP — протокол контекста модели.
- Агент.
- Дообучение (fine-tuning).
- Квантование.

Все шесть понятий разобраны в одном видео: [«Разработка ИИ-систем: LLM, RAG, MCP, агент, дообучение и квантование»](https://www.youtube.com/watch?v=lnfWvX66FUk).

Вы услышите эти термины уже на первой встрече. «Что нам выбрать: RAG или дообучение?», «Может ли агент сделать это за нас?», «Сможем ли мы запустить модель на собственных серверах?» Теперь у нас есть общая картина. На следующих шагах разберём каждое понятие по отдельности, чтобы уверенно отвечать на такие вопросы.

## Шаг 1. Основы ИИ и машинного обучения

Разберём основы машинного обучения, которые нужны каждому FDE, чтобы разговаривать с командами по работе с данными, понимать данные заказчика и определять, насколько хороша модель. Сосредоточимся на том, что пригодится на практике.

- [Что такое машинное обучение?](https://outcomeschool.com/blog/machine-learning)
- [Чем обучение с учителем отличается от обучения без учителя?](https://outcomeschool.com/blog/supervised-vs-unsupervised-learning)
- [Что такое конструирование признаков в машинном обучении?](https://outcomeschool.com/blog/feature-engineering)
- [Конструирование признаков в машинном обучении](https://www.youtube.com/watch?v=QLlywrWuXag) (видео)
- [Что такое унитарное кодирование (one-hot encoding) в машинном обучении?](https://outcomeschool.com/blog/one-hot-encoding)
- [Унитарное кодирование в машинном обучении](https://www.youtube.com/watch?v=6AmedU5i9go) (видео)
- [Зачем разделять данные на обучающую, валидационную и тестовую выборки?](https://outcomeschool.com/blog/train-validation-test-split)
- [В чём состоит компромисс между смещением и дисперсией?](https://outcomeschool.com/blog/bias-variance-tradeoff)
- [Что такое эпоха, пакет (батч), размер пакета и итерация в машинном обучении?](https://outcomeschool.com/blog/epoch-batch-and-iteration)
- [Эпоха, пакет, размер пакета и итерация](https://www.youtube.com/watch?v=NFLlXE-6vno) (видео)
- [Как устроена матрица ошибок классификации?](https://outcomeschool.com/blog/confusion-matrix)
- [Точность (precision) и полнота (recall): в чём разница?](https://outcomeschool.com/blog/precision-vs-recall)
- [Что такое нейронная сеть и как она работает?](https://outcomeschool.com/blog/neural-network)
- [Зачем нейронным сетям функции активации? Сигмоида, tanh, ReLU и softmax](https://outcomeschool.com/blog/activation-functions)
- [Что такое функция softmax и как она работает?](https://outcomeschool.com/blog/softmax-function)
- [Функция активации softmax в машинном обучении](https://www.youtube.com/watch?v=2Zx6x01WwWM) (видео)
- [Что такое логиты в машинном обучении?](https://outcomeschool.com/blog/logits-in-machine-learning)
- [Как работает градиентный спуск?](https://outcomeschool.com/blog/math-behind-gradient-descent)
- [Что такое обучение с подкреплением?](https://outcomeschool.com/blog/reinforcement-learning)

## Шаг 2. Как работают большие языковые модели

Посмотрим, как LLM устроена изнутри, как она генерирует текст и в каких случаях ошибается. FDE должен уметь объяснить заказчику, почему модель выдумала ответ, почему она упустила факт из длинного документа или почему ответ приходится ждать.

- [Что такое генеративный ИИ?](https://outcomeschool.com/blog/what-is-generative-ai)
- [Как работает большая языковая модель (LLM)?](https://outcomeschool.com/blog/large-language-model-llm)
- [Что такое авторегрессионные модели?](https://outcomeschool.com/blog/autoregressive-models)
- [Как устроено предварительное обучение модели?](https://outcomeschool.com/blog/llm-pretraining)
- [Токенизация в LLM](https://outcomeschool.com/blog/tokenization-in-llms)
- [Токенизация в больших языковых моделях](https://www.youtube.com/watch?v=sK2s9I84EVI) (видео)
- [Что такое кодирование пар байтов (BPE) в LLM?](https://outcomeschool.com/blog/bpe-in-llms)
- [Что такое эмбеддинги (векторные представления)?](https://outcomeschool.com/blog/what-are-embeddings)
- [Эмбеддинги в машинном обучении](https://www.youtube.com/watch?v=LedXW6xl21s) (видео)
- [Как работает косинусное сходство?](https://outcomeschool.com/blog/cosine-similarity)
- [Как устроена архитектура трансформера?](https://outcomeschool.com/blog/decoding-transformer-architecture)
- [Что такое самовнимание (self-attention) в трансформерах?](https://outcomeschool.com/blog/self-attention-in-transformers)
- [Как менялась архитектура больших языковых моделей](https://outcomeschool.com/blog/evolution-of-llm-architecture)
- [Чем жадное декодирование отличается от лучевого поиска?](https://outcomeschool.com/blog/greedy-decoding-vs-beam-search)
- [Как температура влияет на текст, который выдаёт LLM?](https://outcomeschool.com/blog/how-does-temperature-control-llm-output)
- [Как работают методы выборки top-k и top-p?](https://outcomeschool.com/blog/how-do-top-k-and-top-p-sampling-work)
- [Стоп-токены в LLM](https://outcomeschool.com/blog/stop-tokens-in-llms)
- [Что такое логарифмы вероятностей (logprobs) в LLM?](https://outcomeschool.com/blog/logprobs-in-llms)
- [Как работает потоковая выдача токенов?](https://outcomeschool.com/blog/how-does-token-streaming-work)
- [Как устроено контекстное окно?](https://outcomeschool.com/blog/context-window)
- [Почему размер контекстного окна LLM ограничен?](https://www.youtube.com/watch?v=CGIhxIaOg3M) (видео)
- [Почему LLM упускают информацию из середины контекста (lost in the middle)?](https://outcomeschool.com/blog/lost-in-the-middle-problem-in-llms)
- [Почему LLM галлюцинируют? Объяснение на уровне токенов](https://outcomeschool.com/blog/why-do-llms-hallucinate-the-token-level-explanation)

## Шаг 3. Как выбрать модель для заказчика

Единственной лучшей модели не существует. Выбор зависит от задачи заказчика, бюджета, допустимой задержки и того, куда разрешено передавать данные. Разберём типы моделей и научимся выбирать между ними.

- [Что такое малые языковые модели (SLM)?](https://outcomeschool.com/blog/small-language-models-slms)
- [Что такое большие модели рассуждений (LRM)?](https://outcomeschool.com/blog/large-reasoning-models)
- [Что такое смесь экспертов (MoE)?](https://outcomeschool.com/blog/mixture-of-experts)
- [Что такое мультимодальный ИИ?](https://outcomeschool.com/blog/multimodal-ai)
- [Как работает визуально-языковая модель (VLM)?](https://outcomeschool.com/blog/vision-language-model-vlm)
- [Что такое маршрутизация запросов между LLM? Как направить каждый запрос подходящей модели](https://outcomeschool.com/blog/llm-routing)

## Шаг 4. Проектирование промптов и контекста

Самый быстрый и дешёвый способ улучшить результат для заказчика — точнее сформулировать инструкции для модели и дать ей более подходящий контекст. В большинстве проектов FDE именно это приносит первый заметный результат.

- [Как устроена работа с промптами (prompt engineering)?](https://outcomeschool.com/blog/prompt-engineering)
- [Как работает системный промпт?](https://outcomeschool.com/blog/system-prompt)
- [Как работает обучение в контексте (in-context learning)?](https://outcomeschool.com/blog/in-context-learning)
- [Как работают промпты с цепочкой рассуждений (chain-of-thought, CoT)?](https://outcomeschool.com/blog/how-does-chain-of-thought-prompting-work)
- [Как получить согласованный ответ по нескольким цепочкам рассуждений (self-consistency)?](https://outcomeschool.com/blog/self-consistency-prompting)
- [Как связывать промпты в цепочки?](https://outcomeschool.com/blog/how-does-prompt-chaining-work)
- [Как работает дерево рассуждений (Tree of Thoughts)?](https://outcomeschool.com/blog/how-does-tree-of-thoughts-work)
- [Что такое проектирование контекста?](https://outcomeschool.com/blog/context-engineering)
- [Как работает сжатие контекста?](https://outcomeschool.com/blog/how-does-context-compaction-work)
- [Как работает кеширование промптов?](https://outcomeschool.com/blog/how-does-prompt-caching-work)

## Шаг 5. RAG на данных заказчика

Научимся строить систему, в которой LLM отвечает на вопросы по документам, заявкам, внутренним вики и базам данных самого заказчика. Системы RAG — пожалуй, самое частое, что приходится создавать FDE. Поэтому пройдём весь путь от основ векторного поиска до продвинутых методов отбора материалов для ответа.

Для краткого знакомства с RAG перед началом посмотрите видео [«Разработка ИИ-систем: LLM, RAG, MCP, агент, дообучение и квантование»](https://www.youtube.com/watch?v=lnfWvX66FUk).

- [Как работает RAG?](https://outcomeschool.com/blog/retrieval-augmented-generation-rag)
- [Как работает модель для получения эмбеддингов?](https://outcomeschool.com/blog/embedding-model)
- [Как устроена векторная база данных?](https://outcomeschool.com/blog/how-does-a-vector-database-work)
- [Как работает приближённый поиск ближайших соседей (ANN)?](https://outcomeschool.com/blog/how-does-approximate-nearest-neighbor-ann-search-work)
- [Как работает алгоритм HNSW?](https://outcomeschool.com/blog/hierarchical-navigable-small-world-hnsw)
- [Как работает семантический поиск?](https://outcomeschool.com/blog/how-does-semantic-search-work)
- [Как устроен инвертированный индекс?](https://outcomeschool.com/blog/inverted-index)
- [Как работает BM25?](https://outcomeschool.com/blog/bm25)
- [Чем разреженные эмбеддинги отличаются от плотных?](https://outcomeschool.com/blog/sparse-vs-dense-embeddings)
- [Как работает гибридный поиск?](https://outcomeschool.com/blog/how-does-hybrid-search-work)
- [Как работает модель повторного ранжирования (reranker)?](https://outcomeschool.com/blog/how-does-a-reranker-work)
- [Как работает оптическое распознавание текста (OCR) с помощью глубокого обучения?](https://outcomeschool.com/blog/optical-character-recognition-ocr)
- [Как делить документы на фрагменты для RAG? Стратегии разбиения](https://outcomeschool.com/blog/chunking-strategies-for-rag)
- [Как работает поиск с учётом контекста (contextual retrieval)?](https://outcomeschool.com/blog/how-does-contextual-retrieval-work)
- [Как работает метод HyDE в RAG?](https://outcomeschool.com/blog/how-does-hyde-work)
- [Как работают переформулирование запроса и поиск по нескольким его вариантам?](https://outcomeschool.com/blog/how-do-query-rewriting-and-multi-query-retrieval-work)
- [Что такое ColBERT? Поиск с поздним взаимодействием представлений запроса и документа](https://outcomeschool.com/blog/decoding-colbert)
- [Как получают эмбеддинги изображений?](https://outcomeschool.com/blog/how-do-image-embeddings-work)
- [Как работает кеш эмбеддингов?](https://outcomeschool.com/blog/how-does-an-embedding-cache-work)
- [Как работает семантическое кеширование?](https://outcomeschool.com/blog/how-does-semantic-caching-work)
- [Что такое RAG с участием агента (agentic RAG)?](https://outcomeschool.com/blog/agentic-rag)
- [Как устроен RAG с участием агента](https://www.youtube.com/watch?v=6nSegpuWJVw) (видео)
- [Что такое GraphRAG? Как графы знаний улучшают RAG](https://outcomeschool.com/blog/graphrag)
- [Что такое безвекторный RAG? Поиск для генерации без эмбеддингов и векторной базы данных](https://outcomeschool.com/blog/vectorless-rag)

## Шаг 6. ИИ-агенты и подключение инструментов

Посмотрим, как LLM переходит от ответов на вопросы к работе в системах заказчика: вызывает API, получает данные из инструментов и выполняет задачи в несколько этапов. Начнём с одного агента, а затем перейдём к системам, в которых несколько агентов работают вместе.

- [Что такое ИИ-агент и как он работает?](https://outcomeschool.com/blog/ai-agent)
- [Как устроен вызов функций в LLM?](https://outcomeschool.com/blog/how-does-function-calling-work-in-llms)
- [Как работает декодирование с ограничениями?](https://outcomeschool.com/blog/constrained-decoding)
- [Что такое рабочий цикл ИИ-агента?](https://outcomeschool.com/blog/ai-agent-loop)
- [Что такое агент ReAct?](https://outcomeschool.com/blog/react-agent)
- [Что такое агент, который сначала составляет план, а затем исполняет его (Plan-and-Execute)?](https://outcomeschool.com/blog/plan-and-execute-agent)
- [Что такое агент с рефлексией, который оценивает собственный результат?](https://outcomeschool.com/blog/reflection-agent)
- [Как работают агенты с участием человека (human-in-the-loop)?](https://outcomeschool.com/blog/human-in-the-loop-agents)
- [Как устроена память ИИ-агента?](https://outcomeschool.com/blog/ai-agent-memory)
- [Как ChatGPT запоминает сведения о вас?](https://outcomeschool.com/blog/how-does-chatgpt-remember-you)
- [Что такое протокол контекста модели (Model Context Protocol, MCP)?](https://outcomeschool.com/blog/what-is-mcp-model-context-protocol)
- [Что такое навыки агентов (agent skills)?](https://outcomeschool.com/blog/what-are-agent-skills)
- [Что такое открытый формат представления знаний (Open Knowledge Format, OKF)?](https://outcomeschool.com/blog/what-is-okf-open-knowledge-format)
- [Что такое многоагентные системы?](https://outcomeschool.com/blog/multi-agent-systems)
- [Что такое субагенты?](https://outcomeschool.com/blog/ai-subagents)
- [Как ИИ-агенты общаются между собой](https://outcomeschool.com/blog/how-ai-agents-communicate)
- [Как работает протокол взаимодействия агентов Agent-to-Agent (A2A)?](https://outcomeschool.com/blog/agent-to-agent-protocol-a2a)
- [Что такое оркестрация в ИИ-системах?](https://outcomeschool.com/blog/ai-orchestration)
- [Как работают агенты, которые управляют компьютером?](https://outcomeschool.com/blog/how-do-computer-use-agents-work)
- [Как работают браузерные агенты?](https://outcomeschool.com/blog/how-do-browser-agents-work)
- [Как работает агент для углублённого исследования темы?](https://outcomeschool.com/blog/deep-research-agent)

## Шаг 7. Разработка агентов и быстрое прототипирование с кодинг-агентами

Разберём инженерные приёмы сборки устойчивых агентных систем, основные фреймворки из корпоративных проектов и устройство современных ИИ-агентов для разработки (кодинг-агентов). От инженера прямого внедрения ждут рабочий прототип на реальных данных за считаные дни, и владение кодинг-агентами напрямую определяет эту скорость.

> *Практика на этом сайте:* проверить навыки безопасной работы с контекстом, хуками, правами и MCP в терминале можно в нашем бесплатном [инженерном тренажёре Claude Code](/trainer/).

- [Что такое проектирование рабочей среды агента (harness engineering)?](https://outcomeschool.com/blog/harness-engineering-in-ai)
- [Что такое проектирование рабочего цикла агента (loop engineering)?](https://outcomeschool.com/blog/what-is-loop-engineering)
- [Что такое проектирование графа выполнения (graph engineering)?](https://outcomeschool.com/blog/what-is-graph-engineering)
- [Как работает LangChain?](https://outcomeschool.com/blog/how-does-langchain-work)
- [Как работает LangGraph?](https://outcomeschool.com/blog/how-does-langgraph-work)
- [Как работает Claude Code?](https://outcomeschool.com/blog/how-does-claude-code-work)
- [Как работает Cursor?](https://outcomeschool.com/blog/how-does-cursor-work)

## Шаг 8. Оценка и наблюдаемость: как показать заказчику пользу системы

Научимся измерять, насколько хорошо система справляется с задачей, и наблюдать за тем, что она делает в эксплуатации. Для FDE оценка качества обязательна: она позволяет показать пользу системы, вовремя заметить ухудшение результатов и получить согласие заказчика на запуск.

- [Как оценивают LLM? Метрики, эталонные тесты и методы](https://outcomeschool.com/blog/llm-evaluation)
- [Что значит использовать LLM в роли судьи?](https://outcomeschool.com/blog/llm-as-a-judge)
- [Как оценить систему RAG?](https://outcomeschool.com/blog/rag-evaluation)
- [Как оценивать ИИ-агентов? Метрики, методы и рекомендуемые практики](https://outcomeschool.com/blog/ai-agent-evaluation)
- [Что такое наблюдаемость ИИ-агента? Трассировки, спаны и метрики](https://outcomeschool.com/blog/ai-agent-observability)
- [Чем дрейф данных отличается от дрейфа концепции?](https://outcomeschool.com/blog/data-drift-vs-concept-drift)

## Шаг 9. Безопасность, защита и доверие к ИИ

Разберёмся, как обеспечить безопасность ИИ-системы в среде заказчика. Для корпоративных заказчиков особенно важно, что модели разрешено говорить и делать, а также от каких попыток нарушить её работу нужно защищаться.

- [Как работают защитные механизмы LLM (guardrails)?](https://outcomeschool.com/blog/how-do-llm-guardrails-work)
- [Что такое внедрение инструкций (prompt injection) в LLM и как от него защититься?](https://outcomeschool.com/blog/prompt-injection-in-llms)
- [Что такое обход ограничений LLM (jailbreaking)?](https://outcomeschool.com/blog/jailbreaking-in-llms)
- [Что такое отравление данных в ИИ?](https://outcomeschool.com/blog/data-poisoning)
- [Как работают водяные знаки в текстах LLM?](https://outcomeschool.com/blog/how-does-llm-watermarking-work)

## Шаг 10. Задержка и стоимость в эксплуатации

Научимся ускорять LLM и снижать стоимость их работы. Если в демонстрационной версии ответа приходится ждать десять секунд или обслуживание каждого пользователя обходится слишком дорого, до промышленной эксплуатации дело не дойдёт. Разберём, что происходит во время инференса, какие методы его ускоряют и какие системы обслуживания моделей заказчик может запустить на своих серверах.

- [Оптимизация инференса LLM](https://outcomeschool.com/blog/llm-inference-optimization)
- [Оптимизация инференса LLM](https://www.youtube.com/watch?v=jV2sCj4lHYk) (видео)
- [Обработка запроса (prefill) и генерация токенов (decode): оптимизация инференса LLM](https://outcomeschool.com/blog/prefill-vs-decode-llm-inference-optimization)
- [Почему приходится ждать первого токена LLM?](https://www.youtube.com/watch?v=XD8DD4cEHu0) (видео)
- [Как LLM использует память графического процессора (GPU)?](https://outcomeschool.com/blog/llm-gpu-memory)
- [Что такое кеш ключей и значений (KV-кеш) в LLM?](https://outcomeschool.com/blog/kv-cache-in-llms)
- [Что такое страничная организация памяти для механизма внимания (Paged Attention) в LLM?](https://outcomeschool.com/blog/paged-attention-in-llms)
- [Что такое непрерывное формирование пакетов запросов (continuous batching) в LLM?](https://outcomeschool.com/blog/continuous-batching-in-llms)
- [Что такое спекулятивное декодирование?](https://outcomeschool.com/blog/speculative-decoding)
- [Зачем при инференсе LLM разделяют стадии prefill и decode?](https://outcomeschool.com/blog/prefill-decode-disaggregation)
- [Как работает квантование моделей?](https://outcomeschool.com/blog/how-does-model-quantization-work)
- [Как устроен формат GGUF?](https://outcomeschool.com/blog/how-does-gguf-work)
- [Как llama.cpp запускает LLM на обычном оборудовании?](https://outcomeschool.com/blog/how-does-llama-cpp-run-llms-on-everyday-hardware)
- [Как работает Ollama?](https://outcomeschool.com/blog/how-does-ollama-work)
- [Как работает vLLM?](https://outcomeschool.com/blog/how-does-vllm-work)
- [Как работает SGLang?](https://outcomeschool.com/blog/how-does-sglang-work)
- [Как работает TensorRT-LLM?](https://outcomeschool.com/blog/how-does-tensorrt-llm-work)

## Шаг 11. Дообучение и адаптация моделей

Что делать, если промптов и RAG недостаточно? Например, заказчику нужны определённый стиль, формат или поведение модели в конкретной предметной области. Или нужна меньшая и более дешёвая модель, которая не уступит большой. FDE должен понимать, когда дообучение оправданно, а когда лучше обойтись без него.

- [Как работает дообучение?](https://outcomeschool.com/blog/how-does-fine-tuning-work)
- [Как устроено дообучение на инструкциях (instruction tuning)?](https://outcomeschool.com/blog/instruction-tuning)
- [Что такое низкоранговая адаптация (LoRA)?](https://outcomeschool.com/blog/lora-low-rank-adaptation-of-llms)
- [Как QLoRA позволяет дообучить модель на одном GPU?](https://outcomeschool.com/blog/quantized-low-rank-adaptation-qlora)
- [Как работает настройка префикса (prefix tuning)?](https://outcomeschool.com/blog/how-does-prefix-tuning-work)
- [Как работает дистилляция знаний?](https://outcomeschool.com/blog/how-does-knowledge-distillation-work)
- [Что такое непрерывное обучение LLM и как оно решает проблему катастрофического забывания?](https://outcomeschool.com/blog/continual-learning-in-llms)
- [Что такое RLHF? Обучение с подкреплением на основе обратной связи от людей](https://outcomeschool.com/blog/reinforcement-learning-from-human-feedback-rlhf)
- [Что такое прямая оптимизация предпочтений (DPO)?](https://outcomeschool.com/blog/direct-preference-optimization-dpo)

## Шаг 12. Проектирование и инфраструктура ИИ-систем

Научимся проектировать ИИ-систему целиком и выбирать, где её запускать. FDE должен уметь вместе с архитекторами заказчика нарисовать всю систему на доске и дать обоснованную рекомендацию: облако, собственные GPU заказчика или выполнение непосредственно на устройстве.

Освоить проектирование шаг за шагом поможет руководство [«Проектирование ИИ-систем»](https://github.com/amitshekhariitbhu/ai-system-design).

- [Как организовано обслуживание запросов к модели (model serving)?](https://outcomeschool.com/blog/model-serving)
- [Как работает шлюз для LLM?](https://outcomeschool.com/blog/llm-gateway)
- [Как работает GPU в задачах глубокого обучения?](https://outcomeschool.com/blog/how-does-a-gpu-work-for-deep-learning)
- [Как работают ядра CUDA?](https://outcomeschool.com/blog/how-do-cuda-kernels-work)
- [Как работает тензорный процессор Google (TPU)?](https://outcomeschool.com/blog/how-does-a-google-tpu-work)
- [Как работает процессор для языковых моделей (LPU)?](https://outcomeschool.com/blog/how-does-an-lpu-work)
- [Как работает нейронный процессор (NPU)?](https://outcomeschool.com/blog/neural-processing-unit-npu)
- [Развёртывание модели в облаке и на устройстве: в чём разница?](https://outcomeschool.com/blog/cloud-vs-on-device-model-deployment)

## Шаг 13. Задача заказчика: голосовой ИИ-агент реального времени

Посмотрим, как всё изученное соединяется в одном решении, которое часто заказывают для службы поддержки, отдела продаж или записи на приём: в голосовом ИИ-агенте, работающем в реальном времени. Здесь нужно разбираться сразу в моделях, агентах, инструментах, задержках, потоковой передаче и проектировании систем. Поэтому такой агент — отличная задача для FDE, которую можно пройти от начала до конца.

- [Как спроектировать голосового ИИ-агента реального времени](https://outcomeschool.com/blog/design-a-real-time-voice-ai-agent)
- [Каскадная архитектура или модель «речь в речь»: что выбрать для голосового агента?](https://outcomeschool.com/blog/cascaded-vs-speech-to-speech)
- [Чем полудуплексный голосовой агент отличается от полнодуплексного?](https://outcomeschool.com/blog/half-duplex-vs-full-duplex-voice-agents)
- [Чем различаются WebRTC и WebSocket применительно к голосовым ИИ-агентам?](https://outcomeschool.com/blog/webrtc-vs-websocket-for-voice-ai)
- [Как голосовой ИИ-агент определяет, чья очередь говорить (turn-taking)?](https://outcomeschool.com/blog/what-is-turn-taking-in-a-voice-ai-agent)
- [Как агент определяет, что собеседник закончил реплику (endpointing)?](https://outcomeschool.com/blog/endpointing-in-voice-agents)
- [Чем определение границ реплики по тишине отличается от определения с помощью модели?](https://outcomeschool.com/blog/silence-vs-model-based-turn-detection)
- [Как динамическое определение конца реплики учитывает темп речи собеседника?](https://outcomeschool.com/blog/dynamic-endpointing)
- [Почему голосовой агент обрывает человека на полуслове?](https://outcomeschool.com/blog/voice-agents-cutting-users-off)
- [Как агент реагирует на длинную паузу, когда собеседник обдумывает ответ?](https://outcomeschool.com/blog/long-pauses-in-voice-agents)
- [Как агент понимает, что собеседник ещё не закончил диктовать номер телефона или электронный адрес?](https://outcomeschool.com/blog/unfinished-input-in-voice-agents)
- [Что такое перебивание агента собеседником (barge-in)?](https://outcomeschool.com/blog/what-is-barge-in-in-a-voice-ai-agent)
- [Как голосовой агент отличает попытку перебить его от кашля или фонового шума?](https://outcomeschool.com/blog/interruption-vs-background-noise)
- [Что такое сигналы слушателя (backchannels) и почему агент не должен замолкать, услышав «угу»?](https://outcomeschool.com/blog/backchannels-in-voice-agents)
- [Как голосовой агент мгновенно прекращает говорить, когда его перебивают?](https://outcomeschool.com/blog/stopping-speech-on-interruption)
- [Как агент сокращает историю разговора, оставляя от своей реплики только то, что собеседник успел услышать?](https://outcomeschool.com/blog/truncating-context-on-interruption)
- [Как агент продолжает разговор, если ошибочно решил, что его перебили?](https://outcomeschool.com/blog/false-interruption-recovery)
- [Как распределить допустимую задержку между компонентами голосового ИИ-агента?](https://outcomeschool.com/blog/voice-agent-latency-budget)
- [Как измеряют задержку от речи собеседника до голосового ответа агента?](https://outcomeschool.com/blog/voice-to-voice-latency)
- [Почему время до первого звука важнее полного времени ответа?](https://outcomeschool.com/blog/time-to-first-audio)
- [Как разбиение текста на предложения ускоряет передачу ответа LLM в систему синтеза речи (TTS)?](https://outcomeschool.com/blog/sentence-chunking-for-tts)
- [Как модель синтеза речи начинает говорить, ещё не получив предложение целиком?](https://outcomeschool.com/blog/streaming-tts)
- [Как спекулятивная генерация позволяет LLM начать готовить ответ, пока собеседник ещё говорит?](https://outcomeschool.com/blog/speculative-generation-in-voice-agents)
- [Как фразы, заполняющие паузу, помогают скрыть задержку голосового агента?](https://outcomeschool.com/blog/filler-phrases-in-voice-agents)
- [Как агент сглаживает задержку, если инструмент долго не отвечает?](https://outcomeschool.com/blog/slow-tool-calls-in-voice-agents)
- [Как написать системный промпт именно для голосового агента, а не для чат-бота?](https://outcomeschool.com/blog/voice-agent-system-prompt)
- [Как работает вызов функций в голосовом ИИ-агенте?](https://outcomeschool.com/blog/function-calling-in-voice-agents)
- [Как агент обрабатывает структурированные данные: даты, числа и адреса?](https://outcomeschool.com/blog/structured-inputs-in-voice-agents)
- [Как агент переспрашивает и исправляет то, что расслышал неверно?](https://outcomeschool.com/blog/confirm-and-correct-in-voice-agents)
- [Как агент отслеживает состояние диалога во время долгого звонка?](https://outcomeschool.com/blog/conversation-state-in-voice-agents)
- [Как в голосовой ИИ-системе агенты передают диалог друг другу?](https://outcomeschool.com/blog/multi-agent-handoffs-in-voice-ai)
- [Как агент решает, когда завершить звонок?](https://outcomeschool.com/blog/call-ending-in-voice-agents)
- [Как словари произношений помогают синтезатору речи правильно произносить имена и названия брендов?](https://outcomeschool.com/blog/pronunciation-dictionaries-for-tts)
- [Как повышение веса ключевых слов помогает системе распознавания речи (ASR) распознавать отраслевые термины?](https://outcomeschool.com/blog/keyword-boosting-in-asr)
- [Как голосовой агент работает с разными акцентами и в шумной обстановке?](https://outcomeschool.com/blog/accents-and-noise-in-voice-agents)
- [Как агент распознаёт смену языка собеседником и переключается на другой язык прямо во время звонка?](https://outcomeschool.com/blog/language-switching-in-voice-agents)
- [Как голосовой ИИ-агент принимает телефонный звонок?](https://outcomeschool.com/blog/phone-calls-in-voice-agents)
- [Как SIP и RTP доставляют телефонный вызов и речь голосовому агенту?](https://outcomeschool.com/blog/sip-and-rtp)
- [Как агент принимает ввод с телефонной клавиатуры (DTMF)?](https://outcomeschool.com/blog/dtmf-in-voice-agents)
- [Как агент распознаёт голосовую почту и автоответчик?](https://outcomeschool.com/blog/answering-machine-detection)
- [Как работает голосовой агент, который сам совершает исходящие звонки?](https://outcomeschool.com/blog/outbound-calling-voice-agent)
- [Как агент переводит звонок на человека и передаёт ему контекст разговора?](https://outcomeschool.com/blog/call-transfer-with-context)
- [Как оценивать голосового ИИ-агента?](https://outcomeschool.com/blog/voice-agent-evaluation)
- [Как автоматически тестировать агента с помощью имитации звонков от собеседников?](https://outcomeschool.com/blog/simulated-caller-testing)
- [Какие метрики важны для голосового агента в эксплуатации?](https://outcomeschool.com/blog/voice-agent-metrics)
- [Как найти причину неудачного разговора по трассировке и записи звонка?](https://outcomeschool.com/blog/debugging-voice-agent-calls)
- [Как защитные механизмы обеспечивают безопасность агента во время реальных звонков?](https://outcomeschool.com/blog/voice-agent-guardrails)
- [Как масштабировать голосового ИИ-агента до тысяч одновременных звонков?](https://outcomeschool.com/blog/scaling-voice-agents)
- [От чего зависит стоимость минуты работы голосового ИИ-агента?](https://outcomeschool.com/blog/voice-agent-cost-per-minute)

## Шаг 14. Подготовка к собеседованиям на позицию FDE

Мы прошли путь от основ ИИ до запуска системы в эксплуатацию у заказчика. Теперь пора подготовиться к собеседованиям.

На собеседованиях на позицию FDE обычно проверяют три вещи:

- **Практическая разработка с кодинг-агентами.** Живая инженерная задача на время: с помощью ИИ-агента для разработки реализовать рабочую функцию, проверить краевые случаи, отладить дефекты и подготовить код к выкладке.
- **Проектирование ИИ-систем.** Под заданную проблему заказчика нужно спроектировать систему RAG, агента или голосового агента и объяснить компромиссы между качеством, задержкой, стоимостью и безопасностью. К этому готовят шаги с 5 по 13 и руководство [«Проектирование ИИ-систем»](https://github.com/amitshekhariitbhu/ai-system-design).
- **Ситуации из практики работы с заказчиками.** Вам дают нечётко поставленную бизнес-задачу. Нужно задать правильные вопросы, определить критерии успеха, выбрать подход и объяснить его простыми словами. К этому готовят шаги 0 и 8.

## Лицензия

Copyright (C) 2026 Outcome School

Оригинальное уведомление правообладателя:

> Licensed under the Apache License, Version 2.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at
>
> http://www.apache.org/licenses/LICENSE-2.0
>
> Unless required by applicable law or agreed to in writing, software distributed under the License is distributed on an "AS IS" BASIS, WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied. See the License for the specific language governing permissions and limitations under the License.

Уведомление об изменениях (Apache License 2.0, п. 4b): редакцией FDE Craft выполнен перевод материала на русский язык, добавлены вводная справка для руководителей и ссылка на практический тренажёр в Шаге 7. Программное обеспечение и материалы распространяются на условиях «как есть» без каких-либо явных или подразумеваемых гарантий; права и ограничения определяет [полный текст Лицензии Apache 2.0](../public/licenses/Apache-2.0.txt).
