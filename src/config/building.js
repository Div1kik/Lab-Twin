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
    department: 'Рентген-микроскопия, Химия, Пиролиз',
    unlocked: false,
    defaultRoom: 'xray_lab'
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
      {
        "x1": 148,
        "y1": 356,
        "x2": 880,
        "y2": 352,
        "thickness": 7
      },
      {
        "x1": 872,
        "y1": 152,
        "x2": 872,
        "y2": 352,
        "thickness": 7
      },
      {
        "x1": 28,
        "y1": 654,
        "x2": 1160,
        "y2": 656,
        "thickness": 7,
        "behindRacks": true
      },
      {
        "x1": 168,
        "y1": 304,
        "x2": 168,
        "y2": 352,
        "thickness": 7
      },
      {
        "x1": 880,
        "y1": 184,
        "x2": 1160,
        "y2": 184,
        "thickness": 7
      },
      {
        "x1": 168,
        "y1": 252,
        "x2": 168,
        "y2": 40,
        "thickness": 7
      },
      {
        "x1": 352,
        "y1": 40,
        "x2": 352,
        "y2": 352,
        "thickness": 7
      },
      {
        "x1": 32,
        "y1": 356,
        "x2": 96,
        "y2": 356,
        "thickness": 7
      },
      {
        "x1": 28,
        "y1": 188,
        "x2": 28,
        "y2": 648,
        "thickness": 7
      },
      {
        "x1": 1156,
        "y1": 656,
        "x2": 1156,
        "y2": 304,
        "thickness": 7
      },
      {
        "x1": 872,
        "y1": 40,
        "x2": 872,
        "y2": 108,
        "thickness": 7
      }
    ],
    doors: [
      {
        "x": 100,
        "y": 352,
        "w": 48,
        "h": 8,
        "color": "#94a3b8"
      },
      {
        "x": 160,
        "y": 256,
        "w": 8,
        "h": 48,
        "color": "#94a3b8"
      },
      {
        "x": 864,
        "y": 112,
        "w": 8,
        "h": 48,
        "color": "#94a3b8"
      }
    ],
    rollerDoors: [
      {
        "x": 1152,
        "y": 196,
        "w": 8,
        "h": 116
      }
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
  }
};