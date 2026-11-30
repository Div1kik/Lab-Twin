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
    subtitle: '1 этаж • Двери по обеим стенам: лаборатория с микроскопом и блок кабинетов с лестницей в прессовый зал',
    width: 980,
    height: 680,
    isoCorner: 'bottom_right',
    isFloor1Corridor: true,
    zones: [],
    walls: [
      { x1: 120, y1: 230, x2: 860, y2: 230, thickness: 8 },
      { x1: 120, y1: 430, x2: 860, y2: 430, thickness: 8 }
    ],
    doors: [
      { x: 310, y: 226, w: 64, h: 10, color: '#38bdf8' },
      { x: 610, y: 226, w: 64, h: 10, color: '#38bdf8' },
      { x: 310, y: 426, w: 64, h: 10, color: '#f59e0b' },
      { x: 610, y: 426, w: 64, h: 10, color: '#f59e0b' }
    ],
    exits: [
      {
        targetRoomId: 'xray_lab',
        label: 'Лаборатория с микроскопом (дверь в коридоре)',
        hint: 'Войти в кабинет двухметрового радиомикроскопа к Юлии'
      },
      {
        targetRoomId: 'floor1_suite',
        label: 'Кабинет с лестницей вниз, лобби и смежными залами',
        hint: 'Войти в кабинет: лестница в прессовый зал справа, лобби 2×2 с кофемашиной, кабинеты 3×3 и 2×3 с кухонькой'
      },
      {
        targetRoomId: 'press_hall',
        label: 'Подвал (-1 этаж) • Прессовый зал',
        hint: 'Спуститься в прессовый зал'
      },
      {
        targetRoomId: 'sports_hall',
        label: '2 этаж • Спортивный зал',
        hint: 'Подняться на 2 этаж в спортивный зал'
      }
    ]
  },

  floor1_suite: {
    id: 'floor1_suite',
    floorId: 'floor_1',
    name: 'Кабинет 1 этажа (лестница в прессовый зал, лобби, 3×3 и 2×3 + кухонька)',
    subtitle: '1 этаж • Вход: лестница в прессовый зал справа; прямо и направо — коридор ~2 м и лобби 2×2 м с кофемашиной; далее кабинеты 3×3 м и 2×3 м с кухонькой',
    width: 1060,
    height: 680,
    isoCorner: 'bottom_right',
    isMultiSuite: true,
    suiteParts: [
      { id: 'entry_hall', name: 'Вход и лестница вниз', x: 110, y: 150, w: 190, h: 360, color: '#475569' },
      { id: 'short_corridor', name: 'Проход (~2 м)', x: 300, y: 150, w: 120, h: 130, color: '#64748b' },
      { id: 'lobby_2x2', name: 'Лобби 2×2 м (кофемашина)', x: 420, y: 150, w: 160, h: 160, color: '#0284c7' },
      { id: 'office_3x3', name: 'Кабинет 3×3 м', x: 420, y: 310, w: 220, h: 220, color: '#0f766e' },
      { id: 'office_2x3_kitchen', name: 'Кабинет 2×3 м + кухонька', x: 640, y: 310, w: 240, h: 220, color: '#b45309' }
    ],
    stairs: {
      x: 225,
      y: 175,
      w: 62,
      h: 170,
      verticalSteps: true,
      label: 'Спуск в прессовый зал'
    },
    zones: [],
    walls: [
      { x1: 110, y1: 150, x2: 580, y2: 150, thickness: 7 },
      { x1: 110, y1: 150, x2: 110, y2: 510, thickness: 7 },
      { x1: 110, y1: 510, x2: 300, y2: 510, thickness: 7 },
      { x1: 300, y1: 280, x2: 300, y2: 510, thickness: 7 },
      { x1: 300, y1: 280, x2: 420, y2: 280, thickness: 7 },
      { x1: 580, y1: 150, x2: 580, y2: 310, thickness: 7 },
      { x1: 420, y1: 310, x2: 880, y2: 310, thickness: 7 },
      { x1: 420, y1: 310, x2: 420, y2: 530, thickness: 7 },
      { x1: 420, y1: 530, x2: 880, y2: 530, thickness: 7 },
      { x1: 640, y1: 310, x2: 640, y2: 530, thickness: 7 },
      { x1: 880, y1: 310, x2: 880, y2: 530, thickness: 7 }
    ],
    doors: [
      { x: 106, y: 350, w: 10, h: 52, color: '#38bdf8' },
      { x: 520, y: 306, w: 52, h: 10, color: '#22c55e' },
      { x: 636, y: 395, w: 10, h: 52, color: '#f59e0b' }
    ],
    exits: [
      {
        targetRoomId: 'floor1_corridor',
        label: '1 этаж • Коридор этажа',
        hint: 'Выйти обратно в коридор 1 этажа'
      },
      {
        targetRoomId: 'press_hall',
        label: 'Подвал (-1 этаж) • Прессовый зал (по лестнице)',
        hint: 'Спуститься вниз по лестнице в прессовый зал'
      },
      {
        targetRoomId: 'xray_lab',
        label: '1 этаж • Лаборатория с микроскопом',
        hint: 'Перейти в соседнюю лабораторию с радиомикроскопом'
      }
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