export const EQUIPMENT = [
  // ==================== ПРЕССОВЫЙ ЗАЛ (press_hall) ====================
  { id: 'drill_1', roomId: 'press_hall', name: 'Сверлильный станок №1', x: 58, y: 74, w: 68, h: 68, rot: 0, color: '#475569', interactive: false },
  { id: 'drill_2', roomId: 'press_hall', name: 'Сверлильный станок №2', x: 58, y: 176, w: 68, h: 68, rot: 0, color: '#475569', interactive: false },

  { id: 'pc_deform', roomId: 'press_hall', name: 'Стол', x: 212, y: 40, w: 88, h: 38, rot: 0, color: '#3b82f6', interactive: false },
  {
    id: 'press_deform', roomId: 'press_hall', name: 'Пресс деформаций',
    x: 196, y: 72, w: 66, h: 94, rot: 90, color: '#0ea5e9', interactive: true,
    gost: 'ГОСТ 28985-91',
    method: 'Определение деформационных характеристик скальных пород: модуль упругости (E) и коэффициент Пуассона (ν) с тензодатчиками.',
    gameType: 'compression', gameTitle: 'Замер деформационных характеристик'
  },
  {
    id: 'vp_vs_stand', roomId: 'press_hall', name: 'Стенд Vp / Vs',
    x: 196, y: 168, w: 52, h: 84, rot: 90, color: '#8b5cf6', interactive: true,
    gost: 'ГОСТ 21153.7-75',
    method: 'Ультразвуковое прозвучивание образцов для определения скоростей продольных (Vp) и поперечных (Vs) упругих волн.',
    gameType: 'ultrasonic', gameTitle: 'Ультразвуковое прозвучивание Vp/Vs'
  },
  {
    id: 'shear_device', roomId: 'press_hall', name: 'Сдвиговый прибор',
    x: 196, y: 276, w: 64, h: 112, rot: 0, color: '#f59e0b', interactive: true,
    gost: 'ГОСТ 21153.5-88',
    method: 'Испытание скальных грунтов на сдвиг по заданной плоскости или по трещине с регистрацией касательных и нормальных усилий.',
    gameType: 'shear', gameTitle: 'Испытание на сдвиг'
  },

  {
    id: 'press_italy', roomId: 'press_hall', name: 'Итальянский пресс',
    x: 368, y: 44, w: 116, h: 120, rot: 0, color: '#10b981', interactive: true,
    gost: 'ГОСТ 21153.2-84',
    method: 'Испытание образцов правильной формы на одноосное сжатие с автоматическим контролем скорости нагружения.',
    gameType: 'compression', gameTitle: 'Одноосное сжатие (Итальянский пресс)'
  },
  {
    id: 'txt_stand', roomId: 'press_hall', name: 'ТХТ (Трёхосное и срез)',
    x: 536, y: 40, w: 96, h: 106, rot: 0, color: '#ef4444', interactive: true,
    gost: 'ГОСТ 21153.8-88 / Срез со сжатием',
    method: 'Трёхосное сжатие в камере высокого давления и срез со сжатием. Работает в связке с гидравлической маслостанцией.',
    gameType: 'triaxial', gameTitle: 'Трёхосное сжатие / Срез со сжатием (ТХТ)'
  },
  { id: 'oil_station', roomId: 'press_hall', name: 'Маслостанция ТХТ', x: 640, y: 40, w: 66, h: 56, rot: 0, color: '#b91c1c', interactive: false },

  { id: 'photo_zone', roomId: 'press_hall', name: 'Фотозона образцов', x: 576, y: 164, w: 64, h: 56, rot: 0, color: '#64748b', interactive: false },
  { id: 'rack_press', roomId: 'press_hall', name: 'Стеллаж', x: 712, y: 108, w: 24, h: 112, rot: 0, color: '#334155', interactive: false },
  {
    id: 'press_russia', roomId: 'press_hall', name: 'Русский пресс',
    x: 616, y: 236, w: 116, h: 140, rot: 90, color: '#10b981', interactive: true,
    gost: 'ГОСТ 21153.2-84',
    method: 'Определение предела прочности при одноосном сжатии на силовом гидравлическом прессе.',
    gameType: 'compression', gameTitle: 'Одноосное сжатие (Русский пресс)'
  },
  {
    id: 'press_china', roomId: 'press_hall', name: 'Китайский пресс',
    x: 632, y: 384, w: 88, h: 128, rot: 180, color: '#ec4899', interactive: true,
    gost: 'ГОСТ 21153.3-85 / ГОСТ 21153.1-75',
    method: 'Испытания на растяжение (бразильский метод) и метод сферических инденторов.',
    gameType: 'indenter', gameTitle: 'Растяжение / Сферический индентор'
  },
  { id: 'pc_china', roomId: 'press_hall', name: 'ПК Китайского пресса', x: 688, y: 520, w: 40, h: 64, rot: 90, color: '#3b82f6', interactive: false },

  { id: 'table_samples_1', roomId: 'press_hall', name: 'Стол с образцами №1', x: 388, y: 204, w: 96, h: 140, rot: 90, color: '#64748b', interactive: false },
  { id: 'table_samples_2', roomId: 'press_hall', name: 'Стол с образцами №2', x: 388, y: 376, w: 96, h: 140, rot: 90, color: '#64748b', interactive: false },

  // ==================== ВСКРЫТИЕ И РАЗМЕТКА (core_opening) ====================
  {
    id: 'core_boxes_1', roomId: 'core_opening', name: 'Ряд керновых ящиков №1',
    x: 110, y: 120, w: 260, h: 140, rot: 0, color: '#d97706', interactive: true,
    gost: 'Журнал приёмки керна',
    method: 'Вскрытие ящиков с керном, сверка интервалов глубин, геотехническое описание и разметка под выпиловку образцов.',
    gameType: 'prep', gameTitle: 'Вскрытие и разметка интервалов керна'
  },
  {
    id: 'core_boxes_2', roomId: 'core_opening', name: 'Ряд керновых ящиков №2',
    x: 420, y: 120, w: 260, h: 140, rot: 0, color: '#d97706', interactive: true,
    gost: 'Журнал приёмки керна',
    method: 'Маркировка цилиндров под одноосное сжатие, растяжение и трёхосные испытания.',
    gameType: 'prep', gameTitle: 'Маркировка образцов перед распиловкой'
  },
  { id: 'core_boxes_3', roomId: 'core_opening', name: 'Ряд керновых ящиков №3 (Резерв)', x: 730, y: 120, w: 260, h: 140, rot: 0, color: '#92400e', interactive: false },
  { id: 'marking_table', roomId: 'core_opening', name: 'Стол геотехнической документации и разметки', x: 260, y: 410, w: 580, h: 120, rot: 0, color: '#475569', interactive: false },

  // ==================== ПРОБОПОДГОТОВКА И РАСПИЛ (sample_prep) ====================
  { id: 'sink', roomId: 'sample_prep', name: 'Раковина', x: 148, y: 392, w: 56, h: 36, rot: 0, color: '#0284c7', interactive: false },
  { id: 'crusher_1', roomId: 'sample_prep', name: 'Дробилка №1', x: 208, y: 392, w: 56, h: 52, rot: 0, color: '#64748b', interactive: false },
  { id: 'vibro_table', roomId: 'sample_prep', name: 'Вибростол', x: 264, y: 396, w: 32, h: 32, rot: 0, color: '#64748b', interactive: false },
  {
    id: 'cryo_chamber', roomId: 'sample_prep', name: 'Криокамера (*)',
    x: 308, y: 396, w: 52, h: 72, rot: 0, color: '#38bdf8', interactive: true,
    gost: 'Мёрзлые породы',
    method: 'Выдержка образцов при отрицательных температурах перед испытаниями в мёрзлом состоянии.',
    gameType: 'prep', gameTitle: 'Режим замораживания в криокамере'
  },
  { id: 'drying_oven_1', roomId: 'sample_prep', name: 'Сушильный шкаф №1 (t°)', x: 364, y: 396, w: 64, h: 44, rot: 0, color: '#f97316', interactive: false },
  { id: 'drying_oven_2', roomId: 'sample_prep', name: 'Сушильный шкаф №2 (t°)', x: 432, y: 396, w: 36, h: 44, rot: 0, color: '#f97316', interactive: false },
  {
    id: 'saw_1', roomId: 'sample_prep', name: 'Камнерезная пила №1',
    x: 480, y: 396, w: 32, h: 68, rot: 0, color: '#10b981', interactive: true,
    gost: 'Подготовка цилиндров',
    method: 'Распиловка керна на цилиндрические образцы заданного соотношения высоты к диаметру (H/D).',
    gameType: 'prep', gameTitle: 'Распиловка керна по размеру'
  },
  {
    id: 'auto_grinder', roomId: 'sample_prep', name: 'Автошлифовальный станок',
    x: 520, y: 396, w: 60, h: 48, rot: 0, color: '#14b8a6', interactive: true,
    gost: 'ГОСТ 21153.2-84 (Торцовка)',
    method: 'Автоматическая шлифовка торцов образца для обеспечения плоскопараллельности опорных граней.',
    gameType: 'prep', gameTitle: 'Торцовка и шлифовка граней'
  },
  { id: 'grinder_2', roomId: 'sample_prep', name: 'Шлифовальный станок (2 диска)', x: 588, y: 396, w: 44, h: 36, rot: 0, color: '#14b8a6', interactive: false },
  {
    id: 'saw_2', roomId: 'sample_prep', name: 'Пила №2',
    x: 656, y: 400, w: 28, h: 64, rot: 0, color: '#10b981', interactive: true,
    gost: 'Подготовка цилиндров',
    method: 'Дополнительная отрезная пила для резки керна и заготовок.',
    gameType: 'prep', gameTitle: 'Распиловка керна на пиле №2'
  },
  {
    id: 'saw_3', roomId: 'sample_prep', name: 'Большая камнерезная пила №3',
    x: 692, y: 386, w: 48, h: 86, rot: 0, color: '#10b981', interactive: true,
    gost: 'Крупногабаритный распил',
    method: 'Крупная камнерезная пила повышенной мощности для распиловки массивного керна и крупных блоков.',
    gameType: 'prep', gameTitle: 'Распиловка на большой пиле №3'
  },
  { id: 'crusher_2', roomId: 'sample_prep', name: 'Дробилка №2', x: 752, y: 396, w: 28, h: 72, rot: 0, color: '#64748b', interactive: false },
  { id: 'sink_2', roomId: 'sample_prep', name: 'Раковина №2', x: 816, y: 404, w: 48, h: 36, rot: 0, color: '#0284c7', interactive: false },

  { id: 'climate_chamber', roomId: 'sample_prep', name: 'Камера поддержания состояния', x: 888, y: 196, w: 180, h: 68, rot: 0, color: '#0ea5e9', interactive: false },
  {
    id: 'mix_station', roomId: 'sample_prep', name: 'Стенд замесов (Весы + Мешалка + Миксер)',
    x: 932, y: 580, w: 180, h: 68, rot: 90, color: '#a855f7', interactive: true,
    gost: 'Закладочные смеси',
    method: 'Единый узел приготовления смесей: точное дозирование на весах, перемешивание в мешалке и миксере.',
    gameType: 'prep', gameTitle: 'Приготовление и дозирование смеси'
  },

  { id: 'prep_scales_left', roomId: 'sample_prep', name: 'Стол + Весы', x: 40, y: 624, w: 180, h: 28, rot: 0, color: '#475569', interactive: false },
  { id: 'rack_c1', roomId: 'sample_prep', name: 'Стеллаж [С]', x: 248, y: 628, w: 76, h: 26, rot: 0, color: '#334155', interactive: false },
  { id: 'rack_bottom_wall', roomId: 'sample_prep', name: 'Стеллаж [С]', x: 316, y: 628, w: 76, h: 26, rot: 0, color: '#334155', interactive: false },
  { id: 'rack_c2', roomId: 'sample_prep', name: 'Стеллаж [С]', x: 492, y: 628, w: 76, h: 26, rot: 0, color: '#334155', interactive: false },
  { id: 'rack_c3', roomId: 'sample_prep', name: 'Стеллаж [С]', x: 748, y: 628, w: 76, h: 26, rot: 0, color: '#334155', interactive: false },
  { id: 'rack_c4', roomId: 'sample_prep', name: 'Стеллаж [С]', x: 828, y: 628, w: 76, h: 26, rot: 0, color: '#334155', interactive: false },
  { id: 'mini_drill', roomId: 'sample_prep', name: 'Мини-буровая установка', x: 580, y: 604, w: 52, h: 52, rot: 0, color: '#0284c7', interactive: false },

  // ==================== 1 ЭТАЖ: РАДИОМИКРОСКОПИЯ (xray_lab) ====================
  {
    id: 'radio_microscope', roomId: 'xray_lab', name: 'Радиомикроскоп (2.0 м)',
    x: 410, y: 170, w: 164, h: 164, rot: 0, color: '#38bdf8', interactive: true,
    gost: 'Микроструктурный и текстурный анализ',
    method: 'Высокоразрешающий двухметровый радиомикроскоп для сканирования текстуры породы, микротрещин, зернистости и фазовых включений.',
    gameType: 'texture_match', gameTitle: 'Радиомикроскоп: Определение соответствия текстур'
  },
  { id: 'xray_console', roomId: 'xray_lab', name: 'Рабочая станция радиомикроскопа', x: 630, y: 210, w: 120, h: 64, rot: 0, color: '#0284c7', interactive: false },
  { id: 'table_thin_sections', roomId: 'xray_lab', name: 'Стол шлифов и эталонов текстур', x: 350, y: 420, w: 280, h: 86, rot: 0, color: '#64748b', interactive: false },
  { id: 'rack_xray', roomId: 'xray_lab', name: 'Архив эталонных шлифов', x: 820, y: 140, w: 42, h: 180, rot: 0, color: '#334155', interactive: false },

  // ==================== 2 ЭТАЖ: СПОРТЗАЛ (sports_hall) ====================
  { id: 'basket_hoop_left', roomId: 'sports_hall', name: 'Баскетбольный щит (Запад)', x: 84, y: 312, w: 28, h: 76, rot: 0, color: '#f97316', interactive: false },
  { id: 'basket_hoop_right', roomId: 'sports_hall', name: 'Баскетбольный щит (Восток)', x: 1008, y: 312, w: 28, h: 76, rot: 0, color: '#f97316', interactive: false },
  { id: 'bench_team_blue', roomId: 'sports_hall', name: 'Скамья команды «Геотехника»', x: 340, y: 58, w: 150, h: 28, rot: 0, color: '#0284c7', interactive: false },
  { id: 'bench_team_orange', roomId: 'sports_hall', name: 'Скамья команды «Аналитика»', x: 630, y: 58, w: 150, h: 28, rot: 0, color: '#ea580c', interactive: false }
,
  // ==================== 1 ЭТАЖ: БЛОК КАБИНЕТОВ (floor1_suite) ====================
  {
    id: 'suite_coffee_machine', roomId: 'floor1_suite', name: 'Кофемашина (Лобби 2×2 м)',
    x: 475, y: 175, w: 48, h: 36, rot: 0, color: '#0284c7', interactive: false
  },
  {
    id: 'suite_kitchen_counter', roomId: 'floor1_suite', name: 'Кухонька (смежная с 2×3 м)',
    x: 745, y: 335, w: 110, h: 52, rot: 0, color: '#f59e0b', interactive: false
  }
];