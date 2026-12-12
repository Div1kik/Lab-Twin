export const FLOORS = [
  {
    id: 'basement',
    name: 'Подвал (-1 этаж)',
    department: 'Лаборатория геотехники',
    unlocked: true,
    defaultRoom: 'press_hall'
  },
  {
    id: 'floor_1',
    name: '1 этаж',
    department: 'Коридор • Радиомикроскопия и блок кабинетов',
    unlocked: true,
    defaultRoom: 'floor1_corridor'
  },
  {
    id: 'floor_2',
    name: '2 этаж',
    department: 'Спортивный зал',
    unlocked: true,
    defaultRoom: 'sports_hall'
  }
];

export const ROOMS = {
  press_hall: {
    id: 'press_hall',
    floorId: 'basement',
    name: 'Прессовый зал',
    subtitle: 'Механические испытания скальных пород, ТХТ, сдвиг и Vp/Vs',
    width: 740,
    height: 680,
    isoCorner: 'bottom_right',
    zones: [
      {
        id: 'mech_workshop',
        label: 'МЕХМАСТЕРСКАЯ\n(В разработке)',
        x: 30, y: 38, w: 153, h: 374,
        type: 'restricted'
      }
    ],
    walls: [
      { x1: 185, y1: 36, x2: 185, y2: 412, thickness: 7 },
      { x1: 28, y1: 486, x2: 185, y2: 486, thickness: 7 }
    ],
    stairs: {
      x: 42,
      y: 502,
      w: 132,
      h: 146,
      verticalSteps: true,
      label: 'Лестница\n(Выход на 1 этаж)'
    },
    exits: [
      {
        targetRoomId: 'core_opening',
        label: 'Зона вскрытия и разметки керна',
        hint: 'Отправиться в освещённый коридор к рядам ящиков с керном'
      },
      {
        targetRoomId: 'sample_prep',
        label: 'Зона пробоподготовки и распила',
        hint: 'Перейти в распиловочную, шлифовальную и зону замеса смесей'
      },
      {
        targetRoomId: 'floor1_corridor',
        label: '1 этаж • Коридор этажа',
        hint: 'Подняться на 1 этаж в коридор с разветвлением по кабинетам'
      }
    ]
  },

  core_opening: {
    id: 'core_opening',
    floorId: 'basement',
    name: 'Зона вскрытия и разметки',
    subtitle: 'Освещённый коридорный участок • Приёмка, вскрытие и маркировка керна',
    width: 1100,
    height: 680,
    zones: [],
    walls: [],
    exits: [
      {
        targetRoomId: 'press_hall',
        label: 'Прессовый зал',
        hint: 'Вернуться в основной зал механических испытаний'
      },
      {
        targetRoomId: 'sample_prep',
        label: 'Зона пробоподготовки и распила',
        hint: 'Передать размеченный керн на распиловку и торцовку'
      }
    ]
  },

  sample_prep: {
    id: 'sample_prep',
    floorId: 'basement',
    name: 'Зона пробоподготовки и распила',
    subtitle: 'Распиловка, шлифовка, сушка, криокамера и замес смесей',
    width: 1160,
    height: 680,
    isoCorner: 'bottom_left',
    drain: { x: 148, y: 472, w: 720, h: 10 },
    zones: [],
    walls: [
      { x1: 148, y1: 356, x2: 880, y2: 352, thickness: 7 },
      { x1: 872, y1: 152, x2: 872, y2: 352, thickness: 7 },
      { x1: 28, y1: 654, x2: 1160, y2: 656, thickness: 7, behindRacks: true },
      { x1: 168, y1: 304, x2: 168, y2: 352, thickness: 7 },
      { x1: 880, y1: 184, x2: 1160, y2: 184, thickness: 7 },
      { x1: 168, y1: 252, x2: 168, y2: 40, thickness: 7 },
      { x1: 352, y1: 40, x2: 352, y2: 352, thickness: 7 },
      { x1: 32, y1: 356, x2: 96, y2: 356, thickness: 7 },
      { x1: 28, y1: 188, x2: 28, y2: 648, thickness: 7 },
      { x1: 1156, y1: 656, x2: 1156, y2: 304, thickness: 7 },
      { x1: 872, y1: 40, x2: 872, y2: 108, thickness: 7 }
    ],
    doors: [
      { x: 100, y: 352, w: 48, h: 8, color: '#94a3b8' },
      { x: 160, y: 256, w: 8, h: 48, color: '#94a3b8' },
      { x: 864, y1: 112, w: 8, h: 48, color: '#94a3b8' }
    ],
    rollerDoors: [
      { x: 1152, y: 196, w: 8, h: 116 }
    ],
    exits: [
      {
        targetRoomId: 'press_hall',
        label: 'Прессовый зал',
        hint: 'Перенести готовые образцы на испытания'
      },
      {
        targetRoomId: 'core_opening',
        label: 'Зона вскрытия и разметки',
        hint: 'Вернуться к ящикам с керном'
      }
    ]
  },

  floor1_corridor: {
    id: 'floor1_corridor',
    floorId: 'floor_1',
    name: 'Коридор 1 этажа',
    subtitle: '1 этаж • Блок №2: продольный коридор, зона отдыха, Чайхона (Б2 1.08), кабинеты и радиомикроскоп',
    width: 980,
    height: 680,
    isoCorner: 'bottom_right',
    isFloor1Corridor: true,
    zones: [],
    walls: [],
    doors: [],
    exits: [
      { targetRoomId: 'floor1_suite', label: '1 этаж • Чайхона (Б2 1.08: К, Электрик, Офис, спуск)', hint: 'Войти в Чайхону: кухонька, Саня (3D/пайка), Максим (2 монитора) и лестница вниз' },
      { targetRoomId: 'floor1_nails', label: '1 этаж • Кабинет «Гвозди» (Александр / Евгенич)', hint: 'Пообщаться с Александром (Евгеничем) и сломать гвоздь' },
      { targetRoomId: 'floor1_openspace', label: '1 этаж • Большой офис (4 рабочих места)', hint: 'Перейти в зал на 4 ПК с двумя мониторами' },
      { targetRoomId: 'floor1_gym_office', label: '1 этаж • Кабинет со штангой (Эдуардыч)', hint: 'Перейти в кабинет со штангой и внутренним отсеком' },
      { targetRoomId: 'xray_lab', label: '1 этаж • Радиомикроскопия (Юлия)', hint: 'Войти в кабинет двухметрового радиомикроскопа' },
      { targetRoomId: 'press_hall', label: 'Подвал (-1 этаж) • Прессовый зал', hint: 'Спуститься в прессовый зал' },
      { targetRoomId: 'sports_hall', label: '2 этаж • Спортивный зал', hint: 'Подняться на 2 этаж в спортивный зал' }
    ]
  },
  floor1_suite: {
    id: 'floor1_suite',
    floorId: 'floor_1',
    name: 'Чайхона (Б2 1.08)',
    subtitle: '1 этаж • Проёмы дверей открыты: вход, отсек Сани, отсек Макса, кофе и спуск в прессовый зал',
    width: 780,
    height: 540,
    isoCorner: 'bottom_right',
    isMultiSuite: true,
    suiteParts: [
      { id: 'chai_entry_coffee', name: 'Вход и кофе (Б2 1.08)', x: 80, y: 90, w: 220, h: 165, color: '#0284c7' },
      { id: 'chai_stair_down', name: 'Спуск в прессовый зал', x: 300, y: 90, w: 190, h: 165, color: '#475569' },
      { id: 'chai_sanya', name: 'Отсек Сани (3D / пайка)', x: 80, y: 255, w: 185, h: 195, color: '#0f766e' },
      { id: 'chai_maxim', name: 'Отсек Макса (2 монитора)', x: 265, y: 255, w: 185, h: 195, color: '#1d4ed8' },
      { id: 'chai_b2_107_part', name: 'Часть Б2 1.07 (Эдуардыч / серая зона)', x: 490, y: 90, w: 220, h: 360, color: '#334155' }
    ],
    stairs: {
      x: 330,
      y: 112,
      w: 115,
      h: 58,
      verticalSteps: false,
      label: 'Спуск в прессовый зал'
    },
    zones: [
      {
        id: 'chai_gray_zone',
        label: 'ПОКА СЕРАЯ ЗОНА\n(Б2 1.07)',
        x: 515, y: 295, w: 175, h: 130,
        type: 'restricted'
      }
    ],
    walls: [
      { x1: 80, y1: 90, x2: 710, y2: 90, thickness: 7 },
      { x1: 80, y1: 90, x2: 80, y2: 270, thickness: 7 },
      { x1: 80, y1: 330, x2: 80, y2: 450, thickness: 7 },
      { x1: 80, y1: 450, x2: 710, y2: 450, thickness: 7 },
      { x1: 80, y1: 255, x2: 210, y2: 255, thickness: 7 },
      { x1: 265, y1: 255, x2: 325, y2: 255, thickness: 7 },
      { x1: 265, y1: 255, x2: 265, y2: 450, thickness: 7 },
      { x1: 450, y1: 255, x2: 450, y2: 450, thickness: 7 },
      { x1: 490, y1: 90, x2: 490, y2: 450, thickness: 7 },
      { x1: 710, y1: 90, x2: 710, y2: 450, thickness: 7 }
    ],
    doors: [
      { x: 76, y: 270, w: 12, h: 60, color: '#38bdf8', open: true },
      { x: 210, y: 251, w: 55, h: 12, color: '#22c55e', open: true },
      { x: 325, y: 251, w: 55, h: 12, color: '#38bdf8', open: true },
      { x: 486, y: 150, w: 12, h: 60, color: '#f59e0b', open: true }
    ],
    exits: [
      { targetRoomId: 'floor1_corridor', label: '1 этаж • Коридор этажа', hint: 'Выйти обратно в коридор 1 этажа' },
      { targetRoomId: 'press_hall', label: 'Подвал (-1 этаж) • Прессовый зал (спуск)', hint: 'Спуститься вниз по лестнице в прессовый зал' },
      { targetRoomId: 'floor1_gym_office', label: '1 этаж • Кабинет Б2 1.07 (Эдуардыч)', hint: 'Перейти в смежный кабинет Б2 1.07' }
    ]
  },
  xray_lab: {
    id: 'xray_lab',
    floorId: 'floor_1',
    name: 'Лаборатория с микроскопом',
    subtitle: '1 этаж • Двухметровый радиомикроскоп и сопоставление микротекстур',
    width: 960,
    height: 680,
    isoCorner: 'bottom_right',
    zones: [],
    walls: [
      { x1: 28, y1: 36, x2: 960, y2: 36, thickness: 7 },
      { x1: 28, y1: 36, x2: 28, y2: 656, thickness: 7 }
    ],
    exits: [
      {
        targetRoomId: 'floor1_corridor',
        label: '1 этаж • Коридор этажа',
        hint: 'Выйти в коридор 1 этажа'
      },
      {
        targetRoomId: 'floor1_suite',
        label: '1 этаж • Блок кабинетов (лобби, 3×3, 2×3 + кухонька)',
        hint: 'Перейти в кабинетный блок на 1 этаже'
      },
      {
        targetRoomId: 'press_hall',
        label: 'Подвал (-1 этаж) • Прессовый зал',
        hint: 'Спуститься в прессовый зал'
      }
    ]
  },

  sports_hall: {
    id: 'sports_hall',
    floorId: 'floor_2',
    name: 'Спортивный зал',
    subtitle: '2 этаж • Игровые площадки и тренировки',
    width: 1120,
    height: 680,
    isBasketballCourt: true,
    zones: [],
    walls: [],
    exits: [
      {
        targetRoomId: 'floor1_corridor',
        label: '1 этаж • Коридор этажа',
        hint: 'Спуститься на 1 этаж в коридор'
      },
      {
        targetRoomId: 'xray_lab',
        label: '1 этаж • Лаборатория с микроскопом',
        hint: 'Перейти в кабинет радиомикроскопии'
      },
      {
        targetRoomId: 'press_hall',
        label: 'Подвал (-1 этаж) • Прессовый зал',
        hint: 'Спуститься в лабораторию геотехники'
      }
    ]
  }
};

